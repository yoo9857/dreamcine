import type { SubtitleOverview } from '@aidream/core'
import { findSubtitleJob, listSubtitleTracks } from '@aidream/db'
import { cdnUrl } from '@aidream/storage/cdn'

import type { RouteSession } from '@/src/auth/types'

import { isEngineOnline } from './engine-status'
import { ownedSubtitleEpisode } from './subtitle-access'

export async function getSubtitleOverview(
  session: RouteSession,
  episodeId: string,
): Promise<SubtitleOverview> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  const assetId = episode.asset?.id
  const { spokenLanguage } = episode
  if (assetId === undefined)
    return { job: null, tracks: [], spokenLanguage, engineOnline: null }
  const [job, tracks, engineOnline] = await Promise.all([
    findSubtitleJob(episodeId),
    listSubtitleTracks(episodeId, assetId),
    isEngineOnline(),
  ])
  return {
    job:
      // 영상이 교체됐다면 옛 영상의 잡이다.
      job === null || job.assetId !== assetId
        ? null
        : {
            status: job.status,
            sourceLanguage: job.sourceLanguage,
            progress: job.progress,
            ahead: job.ahead,
            errorCode: job.errorCode,
            updatedAt: job.updatedAt.toISOString(),
          },
    tracks: tracks.map(({ objectKey, ...track }) => ({
      ...track,
      url: cdnUrl(objectKey),
    })),
    spokenLanguage,
    engineOnline,
  }
}
