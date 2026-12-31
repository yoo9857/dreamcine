import { AppError } from '@aidream/core'
import { updateMembership, type MembershipUpdate } from '@aidream/db'
import { z } from 'zod'

import { getLogger } from '@/src/lib/logger'
import { assertRewardsEnabled } from '@/src/services/rewards/rewards-switch'

import { verifyAppStoreJws } from './app-store-jws'
import {
  appStoreBundleId,
  readVipTransaction,
  withRenewal,
} from './app-store-transaction'

export const AppStoreNotificationSchema = z.object({
  signedPayload: z.string().min(1).max(100_000),
})

/** App Store Server Notifications V2. 시험 알림에는 거래가 없다. */
const PayloadSchema = z.object({
  notificationType: z.string(),
  subtype: z.string().optional(),
  notificationUUID: z.string(),
  data: z
    .object({
      signedTransactionInfo: z.string().optional(),
      signedRenewalInfo: z.string().optional(),
    })
    .optional(),
})

export interface AppStoreNotificationDependencies {
  readonly verify: (jws: string) => unknown
  readonly update: typeof updateMembership
}

/**
 * 갱신, 해지, 환불, 결제 실패를 반영한다.
 *
 * 알림의 종류로 가르지 않는다. 어떤 알림이든 그때의 거래와 갱신 정보가 함께
 * 오므로 그것만 옮기면 되고, 새 종류가 생겨도 틀리지 않는다.
 */
export async function handleAppStoreNotification(
  signedPayload: string,
  dependencies: AppStoreNotificationDependencies = {
    verify: verifyAppStoreJws,
    update: updateMembership,
  },
): Promise<MembershipUpdate | 'NO_TRANSACTION'> {
  assertRewardsEnabled()
  const bundleId = appStoreBundleId()
  if (bundleId === null) throw new AppError('E_NOT_FOUND')

  const parsed = PayloadSchema.safeParse(dependencies.verify(signedPayload))
  if (!parsed.success) {
    throw new AppError(
      'E_VALIDATION',
      { reason: 'store-notification-invalid' },
      parsed.error,
    )
  }
  const { data, notificationType, notificationUUID, subtype } = parsed.data
  if (data?.signedTransactionInfo === undefined) return 'NO_TRANSACTION'

  const { state } = readVipTransaction(
    dependencies.verify(data.signedTransactionInfo),
    bundleId,
  )
  const outcome = await dependencies.update(
    data.signedRenewalInfo === undefined
      ? state
      : withRenewal(state, dependencies.verify(data.signedRenewalInfo)),
  )
  getLogger().info(
    { notificationType, subtype, notificationUUID, outcome },
    'app store notification',
  )
  return outcome
}
