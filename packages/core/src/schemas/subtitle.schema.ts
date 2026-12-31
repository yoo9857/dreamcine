import { z } from 'zod'

import { SubtitleJobStatus } from '../enums.js'
import { LIMITS } from '../limits.js'
import { SPOKEN_LANGUAGES } from '../rules/subtitle-language.js'
import { SUBTITLE_CHECKS } from '../rules/subtitle.js'
import { SubtitleTrackResponseSchema } from './subtitle-track.schema.js'

export const SubtitleCueSchema = z
  .object({
    startMs: z.number().int().min(0),
    endMs: z.number().int().min(1),
    /** 비어 있으면 아직 쓰지 않은 문장이다. 시청자에게는 나가지 않는다. */
    text: z.string().trim().max(LIMITS.SUBTITLE_CUE_MAX_LEN),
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

/** 작가의 자막 목록 한 줄. 문장은 싣지 않고 수만 센다. */
export const StudioSubtitleTrackSchema = SubtitleTrackResponseSchema.extend({
  /** 시청자에게 보이는가. 직접 쓰는 자막은 공개하기 전까지 보이지 않는다. */
  isPublished: z.boolean(),
  sentences: z.number().int().min(0),
  /** 아직 쓰지 않은 문장. */
  blanks: z.number().int().min(0),
  /** AI 가 확신하지 못해 사람이 봐야 하는 문장. */
  checks: z.number().int().min(0),
})

export const SubtitleOverviewSchema = z.object({
  job: SubtitleJobResponseSchema.nullable(),
  tracks: z.array(StudioSubtitleTrackSchema),
  /** 영상에서 말하는 언어. 시청자에게 자막을 켜 둘지 정하는 데 쓴다. */
  spokenLanguage: z.string(),
  /** 자막 엔진이 최근에 일감을 물어 왔는가. 확인할 수 없으면 null. */
  engineOnline: z.boolean().nullable(),
})

export const SubtitleDocumentSchema = z.object({
  language: z.string(),
  label: z.string(),
  version: z.number().int().min(1),
  isPublished: z.boolean(),
  cues: z.array(SubtitleCueSchema),
})

/**
 * 직접 넣는 자막. 파일에서 읽은 문장을 보내거나, 다른 언어의 시각만 빌려 온다.
 * 둘 다 없으면 빈 자막에서 시작한다.
 */
export const CreateSubtitleSchema = z.union([
  z.object({
    cues: z.array(SubtitleCueSchema).min(1).max(LIMITS.SUBTITLE_CUES_MAX),
    /** 같은 언어의 자막이 이미 있으면 새 파일로 바꾼다. */
    replace: z.boolean().optional(),
  }),
  z.object({ timingFrom: z.string().min(2).max(10) }),
  z.object({}).strict(),
])

export const SubtitleVisibilitySchema = z.object({ isPublished: z.boolean() })

export const SpokenLanguageSchema = z.object({
  spokenLanguage: z
    .string()
    .refine((code) =>
      SPOKEN_LANGUAGES.some((language) => language.code === code),
    ),
})

export const SaveSubtitleSchema = z.object({
  /** 내가 열었을 때의 판. 그 사이 다시 만들어졌으면 덮어쓰지 않는다. */
  version: z.number().int().min(1),
  cues: z.array(SubtitleCueSchema).max(LIMITS.SUBTITLE_CUES_MAX),
})

export type SubtitleJobResponse = z.infer<typeof SubtitleJobResponseSchema>
export type SubtitleOverview = z.infer<typeof SubtitleOverviewSchema>
export type SubtitleDocument = z.infer<typeof SubtitleDocumentSchema>
export type SaveSubtitleInput = z.infer<typeof SaveSubtitleSchema>
export type StudioSubtitleTrack = z.infer<typeof StudioSubtitleTrackSchema>
export type CreateSubtitleInput = z.infer<typeof CreateSubtitleSchema>
