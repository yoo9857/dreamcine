import { AppError } from '@aidream/core'
import { updateMembership, type MembershipUpdate } from '@aidream/db'
import { z } from 'zod'

import { GOOGLE_TOKEN } from '@/src/auth/google'
import { verifyServiceToken } from '@/src/auth/identity-token'
import { getLogger } from '@/src/lib/logger'
import { assertRewardsEnabled } from '@/src/services/rewards/rewards-switch'

import { acknowledgePlayPurchase } from './acknowledge-play-purchase'
import { playStoreClient, type PlayStoreClient } from './play-store-client'
import {
  playNotificationSettings,
  playStoreSettings,
  type PlayNotificationSettings,
} from './play-store-settings'
import { readPlaySubscription } from './play-store-subscription'

/** Pub/Sub 이 감싸 보내는 모양. 알맹이는 base64 로 든 JSON 이다. */
export const PlayPushSchema = z.object({
  message: z.object({
    data: z.string().min(1).max(100_000),
    messageId: z.string().optional(),
  }),
})

const NotificationSchema = z.object({
  packageName: z.string(),
  subscriptionNotification: z
    .object({ notificationType: z.number().int(), purchaseToken: z.string() })
    .optional(),
  voidedPurchaseNotification: z
    .object({ purchaseToken: z.string() })
    .optional(),
})

export interface PlayNotificationDependencies {
  readonly verifySender: (
    authorization: string | null,
    settings: PlayNotificationSettings,
  ) => Promise<void>
  readonly client: PlayStoreClient
  readonly update: typeof updateMembership
}

export type PlayNotificationOutcome =
  | MembershipUpdate
  /** 시험 알림이거나 구독이 아닌 알림이다. */
  | 'NOT_A_SUBSCRIPTION'
  | 'OTHER_APP'
  /** Google 이 이미 잊은 구매다. */
  | 'GONE'

/** 우리가 정한 서비스 계정이 보낸 것인지 확인한다. */
export async function verifyPlaySender(
  authorization: string | null,
  settings: PlayNotificationSettings,
): Promise<void> {
  const token = /^Bearer (.+)$/u.exec(authorization ?? '')?.[1]
  if (token === undefined) throw new AppError('E_AUTH_REQUIRED')
  const sender = await verifyServiceToken(token, {
    ...GOOGLE_TOKEN,
    audiences: [settings.audience],
  })
  if (!sender.emailVerified || sender.email !== settings.senderEmail) {
    throw new AppError('E_PERM_DENIED', { reason: 'play-other-sender' })
  }
}

/**
 * 갱신, 해지, 환불, 결제 실패를 반영한다. 알림에는 "바뀌었다" 는 말만 있으므로 종류를
 * 가르지 않고 Google 에 지금 상태를 다시 묻는다. 순서가 뒤바뀌거나 두 번 와도 같다.
 *
 * Google 에 묻지 못하면 오류로 답한다. 그러면 Pub/Sub 이 같은 알림을 다시 보낸다.
 */
export async function handlePlayNotification(
  authorization: string | null,
  data: string,
  now: Date,
  dependencies: PlayNotificationDependencies = {
    verifySender: verifyPlaySender,
    client: playStoreClient,
    update: updateMembership,
  },
): Promise<PlayNotificationOutcome> {
  assertRewardsEnabled()
  const settings = playStoreSettings()
  const sender = playNotificationSettings()
  if (settings === null || sender === null) throw new AppError('E_NOT_FOUND')
  await dependencies.verifySender(authorization, sender)

  const notification = parseNotification(data)
  if (notification.packageName !== settings.packageName) return 'OTHER_APP'
  const purchaseToken =
    notification.subscriptionNotification?.purchaseToken ??
    notification.voidedPurchaseNotification?.purchaseToken
  if (purchaseToken === undefined) return 'NOT_A_SUBSCRIPTION'

  const payload = await dependencies.client.read(settings, purchaseToken)
  if (payload === null) return 'GONE'
  const subscription = readPlaySubscription(payload, purchaseToken, now)
  if (subscription.isWaitingForPayment) return 'UNKNOWN'
  const outcome = await dependencies.update(subscription.state)
  // 아직 아무도 등록하지 않은 구매는 확인하지 않는다. 주인 없이 돈만 받게 된다.
  if (outcome === 'APPLIED') {
    await acknowledgePlayPurchase(settings, subscription, dependencies.client)
  }
  getLogger().info(
    {
      notificationType: notification.subscriptionNotification?.notificationType,
      membership: subscription.state.originalTransactionId,
      outcome,
    },
    'play store notification',
  )
  return outcome
}

function parseNotification(data: string): z.infer<typeof NotificationSchema> {
  try {
    return NotificationSchema.parse(
      JSON.parse(Buffer.from(data, 'base64').toString('utf8')),
    )
  } catch (error: unknown) {
    throw new AppError(
      'E_VALIDATION',
      { reason: 'store-notification-invalid' },
      error,
    )
  }
}
