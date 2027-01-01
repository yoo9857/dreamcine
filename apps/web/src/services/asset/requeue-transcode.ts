import { QUEUE } from '@aidream/queue'

import { retryJob } from '@/src/lib/enqueue'
import { getLogger } from '@/src/lib/logger'

/**
 * 자산은 이미 PENDING 으로 바뀌었다. 여기서 실패를 돌려주면 다시 누르는 것도
 * "실패 상태가 아님" 으로 거부된다. 업로드 완료와 같이 기록만 남긴다 —
 * 보낸 요청은 Redis 가 돌아오면 나간다.
 */
export async function requeueTranscode(assetId: string): Promise<void> {
  try {
    await retryJob(QUEUE.VIDEO_TRANSCODE, assetId, { assetId })
  } catch (error: unknown) {
    getLogger().error({ err: error, assetId }, 'transcode retry enqueue failed')
  }
}
