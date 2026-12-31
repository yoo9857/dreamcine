import {
  AppError,
  isSubtitleLanguage,
  normalizeCues,
  subtitleLanguageNative,
  type CreateSubtitleInput,
  type SaveSubtitleInput,
  type SubtitleCue,
  type SubtitleDocument,
} from '@aidream/core'
import {
  createSubtitleTrack,
  deleteSubtitleTrack,
  findSubtitleDocument,
  saveSubtitleDocument,
  setSpokenLanguage,
  setSubtitlePublished,
  type SubtitleDocumentRecord,
} from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { ownedSubtitleEpisode, readyAsset } from './subtitle-access'
import { storeSubtitle } from './subtitle-storage'

async function openDocument(
  session: RouteSession,
  episodeId: string,
  language: string,
): Promise<{
  readonly episodeId: string
  readonly assetId: string
  readonly durationMs: number
  readonly document: SubtitleDocumentRecord
}> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  const asset = readyAsset(episode)
  const document = await findSubtitleDocument(episode.id, asset.id, language)
  if (document === null) throw new AppError('E_SUBTITLE_NOT_FOUND')
  return {
    episodeId: episode.id,
    assetId: asset.id,
    durationMs: asset.durationSec * 1000,
    document,
  }
}

function toResponse(document: SubtitleDocumentRecord): SubtitleDocument {
  return {
    language: document.language,
    label: document.label,
    version: document.version,
    isPublished: document.isPublished,
    cues: [...document.cues],
  }
}

/** 겹치거나 영상 밖으로 나간 자막을 말없이 버리지 않는다. */
function checked(
  cues: readonly SubtitleCue[],
  durationMs: number,
): readonly SubtitleCue[] {
  const fitted = normalizeCues(cues, durationMs, { keepBlank: true })
  if (fitted.length !== cues.length)
    throw new AppError('E_VALIDATION', { reason: 'cue-timing' })
  return fitted
}

/** 시청자가 고를 수 있는 자막에는 읽을 문장이 하나라도 있어야 한다. */
function assertReadable(cues: readonly SubtitleCue[]): void {
  if (cues.every((cue) => cue.text === ''))
    throw new AppError('E_VALIDATION', { reason: 'empty-subtitle' })
}

export async function getSubtitleDocument(
  session: RouteSession,
  episodeId: string,
  language: string,
): Promise<SubtitleDocument> {
  return toResponse((await openDocument(session, episodeId, language)).document)
}

/**
 * 작가가 직접 넣는 자막.
 *
 * 문장을 가져온 자막은 다 쓴 것이라 바로 공개한다. 이제부터 쓸 자막은 공개할
 * 때까지 작가에게만 보인다.
 */
export async function createSubtitle(
  session: RouteSession,
  episodeId: string,
  language: string,
  input: CreateSubtitleInput,
): Promise<SubtitleDocument> {
  if (!isSubtitleLanguage(language))
    throw new AppError('E_VALIDATION', { fields: ['language'] })
  const episode = await ownedSubtitleEpisode(session, episodeId)
  const asset = readyAsset(episode)
  const isPublished = 'cues' in input
  const cues =
    'cues' in input
      ? checked(input.cues, asset.durationSec * 1000)
      : 'timingFrom' in input
        ? await borrowTiming(episode.id, asset.id, input.timingFrom)
        : []
  if (isPublished) assertReadable(cues)
  const label = subtitleLanguageNative(language)
  const created = await createSubtitleTrack({
    episodeId: episode.id,
    assetId: asset.id,
    language,
    label,
    objectKey: await storeSubtitle(asset.id, language, cues),
    isPublished,
    replace: 'cues' in input && input.replace === true,
    cues,
    now: new Date(),
  })
  if (!created)
    throw new AppError('E_DB_CONFLICT', { reason: 'subtitle-exists' })
  return getSubtitleDocument(session, episodeId, language)
}

async function borrowTiming(
  episodeId: string,
  assetId: string,
  language: string,
): Promise<readonly SubtitleCue[]> {
  const source = await findSubtitleDocument(episodeId, assetId, language)
  if (source === null) throw new AppError('E_SUBTITLE_NOT_FOUND')
  return source.cues.map(({ startMs, endMs }) => ({ startMs, endMs, text: '' }))
}

export async function saveSubtitle(
  session: RouteSession,
  episodeId: string,
  language: string,
  input: SaveSubtitleInput,
): Promise<SubtitleDocument> {
  const { document, ...place } = await openDocument(
    session,
    episodeId,
    language,
  )
  const cues = checked(input.cues, place.durationMs)
  if (document.isPublished) assertReadable(cues)
  if (document.version !== input.version) throw new AppError('E_DB_CONFLICT')
  const objectKey = await storeSubtitle(place.assetId, language, cues)
  const version = await saveSubtitleDocument({
    episodeId: place.episodeId,
    assetId: place.assetId,
    language,
    version: input.version,
    objectKey,
    cues,
    now: new Date(),
  })
  if (version === null) throw new AppError('E_DB_CONFLICT')
  return toResponse({ ...document, version, cues })
}

export async function publishSubtitle(
  session: RouteSession,
  episodeId: string,
  language: string,
  isPublished: boolean,
): Promise<void> {
  const { document, ...place } = await openDocument(
    session,
    episodeId,
    language,
  )
  if (isPublished) assertReadable(document.cues)
  await setSubtitlePublished({
    episodeId: place.episodeId,
    assetId: place.assetId,
    language,
    isPublished,
  })
}

export async function removeSubtitle(
  session: RouteSession,
  episodeId: string,
  language: string,
): Promise<void> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  if (!(await deleteSubtitleTrack(episode.id, language)))
    throw new AppError('E_SUBTITLE_NOT_FOUND')
}

export async function changeSpokenLanguage(
  session: RouteSession,
  episodeId: string,
  language: string,
): Promise<void> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  await setSpokenLanguage(episode.id, language)
}
