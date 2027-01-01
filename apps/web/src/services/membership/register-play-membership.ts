import {
  AppError,
  type RegisterPlayMembershipInput,
  type Rewards,
} from '@aidream/core'
import { registerMembership } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'
import { getRewards } from '@/src/services/rewards/get-rewards'
import { assertRewardsEnabled } from '@/src/services/rewards/rewards-switch'

import { acknowledgePlayPurchase } from './acknowledge-play-purchase'
import { playStoreClient, type PlayStoreClient } from './play-store-client'
import { playStoreSettings } from './play-store-settings'
import { readPlaySubscription } from './play-store-subscription'
import { storeAccountToken } from './store-account-token'

export interface RegisterPlayMembershipDependencies {
  readonly client: PlayStoreClient
  readonly register: typeof registerMembership
  readonly rewards: typeof getRewards
}

/**
 * 앱이 산 구독을 이 회원의 VIP 로 등록한다. 앱의 말은 믿지 않고 토큰으로 Google 에
 * 직접 묻는다. 앱은 켤 때마다 가진 구매를 모두 다시 보내므로, 결제 직후 앱이 꺼졌거나
 * 새 휴대폰으로 옮겨도 여기서 되살아난다.
 */
export async function registerPlayMembership(
  session: RouteSession,
  { purchaseToken }: RegisterPlayMembershipInput,
  now: Date,
  dependencies: RegisterPlayMembershipDependencies = {
    client: playStoreClient,
    register: registerMembership,
    rewards: getRewards,
  },
): Promise<Rewards> {
  assertRewardsEnabled()
  const settings = playStoreSettings()
  if (settings === null) throw new AppError('E_NOT_FOUND')

  const payload = await dependencies.client.read(settings, purchaseToken)
  if (payload === null) {
    throw new AppError('E_VALIDATION', { reason: 'store-token-unknown' })
  }
  const subscription = readPlaySubscription(payload, purchaseToken, now)
  if (
    subscription.accountToken !== null &&
    subscription.accountToken !== storeAccountToken(session.userId)
  ) {
    throw new AppError('E_VALIDATION', { reason: 'store-other-account' })
  }
  // 아직 돈을 내지 않았다. 내면 Google 이 알려 오고 앱도 다시 보낸다.
  if (!subscription.isWaitingForPayment) {
    const update = await dependencies.register(
      session.userId,
      subscription.state,
    )
    if (update === 'OTHER_OWNER') {
      throw new AppError('E_VALIDATION', { reason: 'store-other-account' })
    }
    await acknowledgePlayPurchase(settings, subscription, dependencies.client)
  }
  return dependencies.rewards(session.userId, now)
}
