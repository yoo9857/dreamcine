import { getLogger } from '@/src/lib/logger'

import type { PlayStoreClient } from './play-store-client'
import type { PlayStoreSettings } from './play-store-settings'
import type { PlaySubscription } from './play-store-subscription'

/**
 * 구독을 우리 표에 적은 **뒤에** 받았다고 알린다. 순서가 바뀌면 적지 못했는데 돈만
 * 받은 구독이 생긴다. 실패해도 VIP 는 이미 켜졌고, 앱을 켤 때마다 다시 시도한다.
 */
export async function acknowledgePlayPurchase(
  settings: PlayStoreSettings,
  { needsAcknowledgement, productId, state }: PlaySubscription,
  client: Pick<PlayStoreClient, 'acknowledge'>,
): Promise<void> {
  if (!needsAcknowledgement || state.purchaseToken === undefined) return
  try {
    await client.acknowledge(settings, productId, state.purchaseToken)
  } catch (error: unknown) {
    getLogger().error(
      { err: error, membership: state.originalTransactionId },
      'play purchase acknowledgement failed',
    )
  }
}
