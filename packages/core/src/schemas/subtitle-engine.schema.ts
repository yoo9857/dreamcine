import { z } from 'zod'

import { LIMITS } from '../limits.js'
import { SUBTITLE_CHECKS } from '../rules/subtitle.js'

// ── 자막 엔진과의 계약 ────────────────────────────────────────────────

const LanguageCodeSchema = z.string().regex(/^[a-z]{2,3}$/u)

export const ClaimSubtitleJobSchema = z.object({
  engine: z.string().trim().min(1).max(60),
})

export const ClaimedSubtitleJobSchema = z.object({
  id: z.string(),
  leaseToken: z.string(),
  sourceLanguage: z.string(),
  targetLanguage: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  durationSec: z.number().int().positive(),
  mediaUrl: z.string().url(),
})

export const SubtitleJobProgressSchema = z.object({
  leaseToken: z.string().min(1),
  progress: z.number().int().min(0).max(99),
})

export const CompleteSubtitleJobSchema = z.object({
  leaseToken: z.string().min(1),
  detectedLanguage: LanguageCodeSchema,
  cues: z
    .array(
      z.object({
        startMs: z.number().int().min(0),
        endMs: z.number().int().min(1),
        text: z.string().max(LIMITS.SUBTITLE_CUE_MAX_LEN),
        sourceText: z.string().max(LIMITS.SUBTITLE_CUE_MAX_LEN),
        check: z.enum(SUBTITLE_CHECKS).optional(),
      }),
    )
    .max(LIMITS.SUBTITLE_CUES_MAX),
})

export const FailSubtitleJobSchema = z.object({
  leaseToken: z.string().min(1),
  /** `NO_SPEECH` 는 다시 해도 같다. 나머지는 재시도한다. */
  reason: z.enum(['NO_SPEECH', 'MEDIA', 'TRANSCRIBE', 'TRANSLATE', 'UNKNOWN']),
})

export type ClaimSubtitleJobInput = z.infer<typeof ClaimSubtitleJobSchema>
export type ClaimedSubtitleJob = z.infer<typeof ClaimedSubtitleJobSchema>
export type SubtitleJobProgressInput = z.infer<typeof SubtitleJobProgressSchema>
export type CompleteSubtitleJobInput = z.infer<typeof CompleteSubtitleJobSchema>
export type FailSubtitleJobInput = z.infer<typeof FailSubtitleJobSchema>
