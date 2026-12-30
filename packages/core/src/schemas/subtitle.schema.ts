import { z } from 'zod'

import { SubtitleJobStatus } from '../enums.js'
import { LIMITS } from '../limits.js'
import { SUBTITLE_CHECKS } from '../rules/subtitle.js'
import { SubtitleTrackResponseSchema } from './subtitle-track.schema.js'

export const SubtitleCueSchema = z
  .object({
    startMs: z.number().int().min(0),
    endMs: z.number().int().min(1),
    text: z.string().trim().min(1).max(LIMITS.SUBTITLE_CUE_MAX_LEN),
    check: z.enum(SUBTITLE_CHECKS).optional(),
  })
  .refine((cue) => cue.endMs > cue.startMs, {
    message: '끝나는 시각은 시작보다 뒤여야 합니다.',
    path: ['endMs'],
  })

export const SubtitleJobResponseSchema = z.object({
  status: z.enum(SubtitleJobStatus),
  sourceLanguage: z.string(),
  progress: z.number().int().min(0).max(100),
  /** 내 앞에서 기다리는 작업 수. 대기 중일 때만 뜻이 있다. */
  ahead: z.number().int().min(0),
  errorCode: z.string().nullable(),
  updatedAt: z.string().datetime(),
})

export const SubtitleOverviewSchema = z.object({
  job: SubtitleJobResponseSchema.nullable(),
  tracks: z.array(SubtitleTrackResponseSchema),
  /** 자막 엔진이 최근에 일감을 물어 왔는가. 확인할 수 없으면 null. */
  engineOnline: z.boolean().nullable(),
})

export const SubtitleDocumentSchema = z.object({
  language: z.string(),
  label: z.string(),
  version: z.number().int().min(1),
  cues: z.array(SubtitleCueSchema),
})

export const SaveSubtitleSchema = z.object({
  /** 내가 열었을 때의 판. 그 사이 다시 만들어졌으면 덮어쓰지 않는다. */
  version: z.number().int().min(1),
  cues: z.array(SubtitleCueSchema).min(1).max(LIMITS.SUBTITLE_CUES_MAX),
})

export type SubtitleJobResponse = z.infer<typeof SubtitleJobResponseSchema>
export type SubtitleOverview = z.infer<typeof SubtitleOverviewSchema>
export type SubtitleDocument = z.infer<typeof SubtitleDocumentSchema>
export type SaveSubtitleInput = z.infer<typeof SaveSubtitleSchema>
