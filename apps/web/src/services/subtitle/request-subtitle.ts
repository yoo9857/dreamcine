import {
  SUBTITLE_TARGET_LANGUAGE,
  type RequestSubtitleInput,
} from '@aidream/core'
import {
  cancelSubtitleJob,
  deleteSubtitleTracks,
  requestSubtitleJob,
} from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { ownedSubtitleEpisode, readyAsset } from './subtitle-access'

export async function requestSubtitle(
  session: RouteSession,
  episodeId: string,
  input: RequestSubtitleInput,
): Promise<void> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  const asset = readyAsset(episode)
  await requestSubtitleJob({
    episodeId: episode.id,
    assetId: asset.id,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: SUBTITLE_TARGET_LANGUAGE,
    now: new Date(),
  })
}

/** `job` 은 만들던 것만 그만두고, `all` 은 이미 있는 자막까지 내린다. */
export async function removeSubtitles(
  session: RouteSession,
  episodeId: string,
  scope: 'job' | 'all',
): Promise<void> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  if (scope === 'job') await cancelSubtitleJob(episode.id)
  else await deleteSubtitleTracks(episode.id)
}
