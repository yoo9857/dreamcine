import { QUEUE } from '@aidream/queue'
import { BUCKET, deletePrefix, hlsPrefix } from '@aidream/storage'

import { enqueue } from '@/src/lib/enqueue'
import { getLogger } from '@/src/lib/logger'

/**
 * 지운 작품의 재생 파일을 없앤다. 작품은 이미 DB 에서 지워졌으므로 던지지 않는다.
 *
 * 평소에는 워커가 지운다. 큐에 맡기지 못했으면 여기서 바로 지운다 — 지워진
 * 작품의 자산은 고아 정리 대상이 아니라서, 그냥 넘어가면 파일이 계속 남는다.
 */
export async function removeEpisodeMedia(assetId: string): Promise<void> {
  try {
    await enqueue(
      QUEUE.EPISODE_MEDIA_DELETE,
      { assetId },
      { jobId: `episode-media-delete-${assetId}`, attempts: 3 },
    )
    return
  } catch (error: unknown) {
    getLogger().error(
      { err: error, assetId },
      'episode media delete enqueue failed; deleting directly',
    )
  }
  try {
    const { failed } = await deletePrefix(BUCKET.HLS, hlsPrefix(assetId))
    if (failed.length > 0) {
      getLogger().error(
        { assetId, failedCount: failed.length },
        'episode media partly left in storage',
      )
    }
  } catch (error: unknown) {
    getLogger().error({ err: error, assetId }, 'episode media left in storage')
  }
}
