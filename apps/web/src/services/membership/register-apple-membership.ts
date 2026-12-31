import {
  AppError,
  type RegisterAppleMembershipInput,
  type Rewards,
} from '@aidream/core'
import { registerMembership } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'
import { getRewards } from '@/src/services/rewards/get-rewards'
import { assertRewardsEnabled } from '@/src/services/rewards/rewards-switch'

import { verifyAppStoreJws } from './app-store-jws'
import { appStoreBundleId, readVipTransaction } from './app-store-transaction'
import { storeAccountToken } from './store-account-token'

export interface RegisterAppleMembershipDependencies {
  readonly verify: (jws: string) => unknown
  readonly register: typeof registerMembership
  readonly rewards: typeof getRewards
}

/**
 * 앱이 산 거래를 이 회원의 VIP 로 등록한다. 앱을 켤 때마다 같은 거래를 다시
 * 보내도 된다.
 *
 * 거래에 새긴 계정이 다르면 거절한다. 새긴 것이 없는 거래(App Store 의 구독
 * 화면에서 바로 산 경우)는 처음 등록한 계정에 묶인다.
 */
export async function registerAppleMembership(
  session: RouteSession,
  input: RegisterAppleMembershipInput,
  now: Date,
  dependencies: RegisterAppleMembershipDependencies = {
    verify: verifyAppStoreJws,
    register: registerMembership,
    rewards: getRewards,
  },
): Promise<Rewards> {
  assertRewardsEnabled()
  const bundleId = appStoreBundleId()
  if (bundleId === null) throw new AppError('E_NOT_FOUND')

  const { state, accountToken, isUpgraded } = readVipTransaction(
    dependencies.verify(input.signedTransaction),
    bundleId,
  )
  if (
    accountToken !== null &&
    accountToken !== storeAccountToken(session.userId)
  ) {
    throw new AppError('E_VALIDATION', { reason: 'store-other-account' })
  }
  // 갈아타기 전의 거래다. 새 상품의 거래가 따로 온다.
  if (!isUpgraded) {
    const update = await dependencies.register(session.userId, state)
    if (update === 'OTHER_OWNER') {
      throw new AppError('E_VALIDATION', { reason: 'store-other-account' })
    }
  }
  return dependencies.rewards(session.userId, now)
}
