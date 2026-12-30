import {
  AppError,
  normalizeCues,
  type SaveSubtitleInput,
  type SubtitleDocument,
} from '@aidream/core'
import { findSubtitleDocument, saveSubtitleDocument } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { ownedSubtitleEpisode, readyAsset } from './subtitle-access'
import { storeSubtitle } from './subtitle-storage'

export async function getSubtitleDocument(
  session: RouteSession,
  episodeId: string,
  language: string,
): Promise<SubtitleDocument> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  const document = await findSubtitleDocument(
    episode.id,
    readyAsset(episode).id,
    language,
  )
  if (document === null) throw new AppError('E_SUBTITLE_NOT_FOUND')
  return {
    language: document.language,
    label: document.label,
    version: document.version,
    cues: [...document.cues],
  }
}

export async function saveSubtitle(
  session: RouteSession,
  episodeId: string,
  language: string,
  input: SaveSubtitleInput,
): Promise<SubtitleDocument> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  const asset = readyAsset(episode)
  const current = await findSubtitleDocument(episode.id, asset.id, language)
  if (current === null) throw new AppError('E_SUBTITLE_NOT_FOUND')
  const cues = normalizeCues(input.cues, asset.durationSec * 1000)
  // 겹치거나 영상 밖으로 나간 자막을 말없이 버리지 않는다.
  if (cues.length !== input.cues.length)
    throw new AppError('E_VALIDATION', { reason: 'cue-timing' })
  if (current.version !== input.version) throw new AppError('E_DB_CONFLICT')
  const objectKey = await storeSubtitle(asset.id, language, cues)
  const version = await saveSubtitleDocument({
    episodeId: episode.id,
    assetId: asset.id,
    language,
    version: input.version,
    objectKey,
    cues,
    now: new Date(),
  })
  if (version === null) throw new AppError('E_DB_CONFLICT')
  return { language, label: current.label, version, cues: [...cues] }
}
