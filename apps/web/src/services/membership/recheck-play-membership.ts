import { findMembershipToCheck, updateMembership } from '@aidream/db'

import { getLogger } from '@/src/lib/logger'
import { rewardsEnabled } from '@/src/services/rewards/rewards-switch'

import { acknowledgePlayPurchase } from './acknowledge-play-purchase'
import { playStoreClient, type PlayStoreClient } from './play-store-client'
import { playStoreSettings } from './play-store-settings'
import { readPlaySubscription } from './play-store-subscription'

export interface RecheckPlayMembershipDependencies {
  readonly find: typeof findMembershipToCheck
  readonly client: PlayStoreClient
  readonly update: typeof updateMembership
}

/** Google 이 답하지 않을 때 이만큼은 다시 묻지 않는다. 보너스 화면이 계속 느려지지 않게 한다. */
const REST_MS = 5 * 60 * 1000
let restUntil = 0

/**
 * 갱신이나 환불 알림을 놓쳤을 때 스스로 바로잡는다. 회원이 보너스 화면을 받을 때
 * 오래된 구독만 다시 묻고, 실패하면 알고 있던 상태를 그대로 쓴다.
 */
export async function recheckPlayMembership(
  userId: string,
  now: Date,
  dependencies: RecheckPlayMembershipDependencies = {
    find: findMembershipToCheck,
    client: playStoreClient,
    update: updateMembership,
  },
): Promise<void> {
  if (!rewardsEnabled()) return
  const settings = playStoreSettings()
  if (settings === null || now.getTime() < restUntil) return
  const stale = await dependencies.find(userId, now)
  if (stale === null) return
  try {
    const payload = await dependencies.client.read(
      settings,
      stale.purchaseToken,
    )
    if (payload === null) return
    const subscription = readPlaySubscription(payload, stale.purchaseToken, now)
    await dependencies.update(subscription.state)
    await acknowledgePlayPurchase(settings, subscription, dependencies.client)
  } catch (error: unknown) {
    restUntil = now.getTime() + REST_MS
    getLogger().error({ err: error, userId }, 'play membership recheck failed')
  }
}
