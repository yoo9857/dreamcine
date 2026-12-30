import {
  AppError,
  normalizeCues,
  subtitleLanguageLabel,
  type ClaimedSubtitleJob,
  type ClaimSubtitleJobInput,
  type CompleteSubtitleJobInput,
  type FailSubtitleJobInput,
  type SubtitleCue,
  type SubtitleJobProgressInput,
} from '@aidream/core'
import {
  claimSubtitleJob,
  completeSubtitleJob,
  expireAbandonedSubtitleJobs,
  failSubtitleJob,
  findLeasedSubtitleJob,
  touchSubtitleJob,
  type NewSubtitleTrack,
} from '@aidream/db'
import { hlsRenditionKey } from '@aidream/storage'
import { cdnUrl } from '@aidream/storage/cdn'
import { createHash, timingSafeEqual } from 'node:crypto'

import { markEngineSeen } from './engine-status'
import { storeSubtitle } from './subtitle-storage'

/**
 * 엔진은 사람이 아니라 프로그램이다. 세션 대신 공유 비밀로 확인한다.
 * 비밀을 설정하지 않은 서버에서는 이 문이 아예 열리지 않는다.
 */
export function assertSubtitleEngine(req: Request): void {
  const expected = process.env.SUBTITLE_ENGINE_TOKEN ?? ''
  const supplied = /^Bearer (.+)$/u.exec(
    req.headers.get('authorization') ?? '',
  )?.[1]
  const digest = (value: string): Buffer =>
    createHash('sha256').update(value).digest()
  if (
    expected.length < 32 ||
    supplied === undefined ||
    !timingSafeEqual(digest(expected), digest(supplied))
  )
    throw new AppError('E_PERM_DENIED', { reason: 'subtitle-engine-token' })
}

export async function claimNextSubtitleJob(
  input: ClaimSubtitleJobInput,
): Promise<{ readonly job: ClaimedSubtitleJob | null }> {
  const now = new Date()
  await markEngineSeen()
  await expireAbandonedSubtitleJobs(now)
  const job = await claimSubtitleJob({ engine: input.engine, now })
  if (job === null) return { job: null }
  const { assetId, renditionName, ...rest } = job
  return {
    job: {
      ...rest,
      mediaUrl: cdnUrl(hlsRenditionKey(assetId, renditionName, 'index.m3u8')),
    },
  }
}

export async function reportSubtitleProgress(
  id: string,
  input: SubtitleJobProgressInput,
): Promise<void> {
  const held = await touchSubtitleJob({ id, ...input, now: new Date() })
  // 회수됐거나 취소된 일감이다. 엔진은 이 응답을 보고 손을 뗀다.
  if (!held) throw new AppError('E_SUBTITLE_NOT_FOUND')
  await markEngineSeen()
}

export async function finishSubtitleJob(
  id: string,
  input: CompleteSubtitleJobInput,
): Promise<void> {
  const job = await findLeasedSubtitleJob(id, input.leaseToken)
  if (job === null) throw new AppError('E_SUBTITLE_NOT_FOUND')
  const durationMs = job.durationSec * 1000
  const pick = (key: 'text' | 'sourceText'): readonly SubtitleCue[] =>
    normalizeCues(
      input.cues.map((cue) => ({
        startMs: cue.startMs,
        endMs: cue.endMs,
        text: cue[key],
        // 고치는 쪽은 번역이다. 원문 자막에는 표시를 남기지 않는다.
        ...(key === 'text' && cue.check !== undefined
          ? { check: cue.check }
          : {}),
      })),
      durationMs,
    )
  const translated = pick('text')
  if (translated.length === 0)
    throw new AppError('E_VALIDATION', { reason: 'empty-subtitle' })

  const foreign = input.detectedLanguage !== job.targetLanguage
  const plan = [
    {
      language: job.targetLanguage,
      label: subtitleLanguageLabel(job.targetLanguage),
      // 외국어 영상은 켜진 채로 시작한다. 한국어 영상이면 필요한 사람만 켠다.
      isDefault: foreign,
      cues: translated,
    },
    ...(foreign
      ? [
          {
            language: input.detectedLanguage,
            label: `${subtitleLanguageLabel(input.detectedLanguage)} (원문)`,
            isDefault: false,
            cues: pick('sourceText'),
          },
        ]
      : []),
  ].filter((track) => track.cues.length > 0)

  const tracks: readonly NewSubtitleTrack[] = await Promise.all(
    plan.map(async (track) => ({
      ...track,
      objectKey: await storeSubtitle(job.assetId, track.language, track.cues),
    })),
  )
  const saved = await completeSubtitleJob({
    id: job.id,
    leaseToken: input.leaseToken,
    episodeId: job.episodeId,
    assetId: job.assetId,
    detectedLanguage: input.detectedLanguage,
    tracks,
    now: new Date(),
  })
  if (!saved) throw new AppError('E_SUBTITLE_NOT_FOUND')
}

export async function abandonSubtitleJob(
  id: string,
  input: FailSubtitleJobInput,
): Promise<void> {
  const status = await failSubtitleJob({
    id,
    leaseToken: input.leaseToken,
    errorCode: input.reason,
    // 대사가 없는 영상은 몇 번을 들어도 대사가 없다.
    retryable: input.reason !== 'NO_SPEECH',
    now: new Date(),
  })
  if (status === null) throw new AppError('E_SUBTITLE_NOT_FOUND')
}
