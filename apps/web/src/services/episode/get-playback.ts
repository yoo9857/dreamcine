import { AppError, type PlaybackResponse } from '@aidream/core'
import { findWatchProgress } from '@aidream/db'
import { cdnUrl, masterUrl, thumbUrl } from '@aidream/storage/cdn'

import { getPlaybackAccess } from '@/src/services/rewards/get-playback-access'

import {
  loadViewableEpisode,
  type ViewEpisodeInput,
} from './load-viewable-episode'

export type GetPlaybackInput = ViewEpisodeInput

export async function getPlayback(
  input: GetPlaybackInput,
): Promise<PlaybackResponse> {
  const viewable = await loadViewableEpisode(input)
  const { episode } = viewable
  const asset = episode.asset
  if (asset?.status !== 'READY' || asset.durationSec === null)
    throw new AppError('E_ASSET_NOT_READY')
  const progress =
    input.session === null
      ? null
      : await findWatchProgress(input.session.userId, episode.id)
  const completionWindowSec = Math.min(
    30,
    Math.max(5, Math.floor(asset.durationSec * 0.05)),
  )
  const access = await getPlaybackAccess(
    viewable,
    asset.durationSec,
    input.session,
    input.now,
  )
  const resumeAtSec =
    progress !== null &&
    !progress.completed &&
    progress.positionSec > 0 &&
    asset.durationSec - progress.positionSec > completionWindowSec
      ? progress.positionSec
      : 0
  // 잠긴 회차에서 이어보기가 미리보기 뒤를 가리키면 처음부터 보여 준다.
  const previewSec = access?.previewSec ?? null
  const isBeyondPreview = previewSec !== null && resumeAtSec >= previewSec
  const hasSeekSprite = asset.renditions.some(
    (rendition) => rendition.name === '1080p',
  )
  return {
    episodeId: episode.id,
    masterUrl: masterUrl(asset.id),
    posterUrl: thumbUrl(asset.id),
    ...(hasSeekSprite
      ? {
          spriteUrl: thumbUrl(asset.id, 'sprite.jpg'),
          spriteVttUrl: thumbUrl(asset.id, 'sprite.vtt'),
        }
      : {}),
    durationSec: asset.durationSec,
    startAtSec: isBeyondPreview ? 0 : resumeAtSec,
    renditions: [...asset.renditions],
    spokenLanguage: episode.language,
    subtitles: episode.subtitles.map(({ objectKey, ...track }) => ({
      ...track,
      url: cdnUrl(objectKey),
    })),
    ...(access === null ? {} : { access }),
  }
}
