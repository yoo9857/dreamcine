import { z } from 'zod'

import { AgeRating } from '../enums.js'
import { SubtitleTrackResponseSchema } from './subtitle-track.schema.js'

export const AgeConfirmSchema = z.object({
  confirmed: z.literal(true),
})

export type AgeConfirmInput = z.infer<typeof AgeConfirmSchema>

export const AgeVerificationClaimSchema = z.object({
  episodeId: z.string(),
  ageRating: z.enum(AgeRating),
  expiresAt: z.number().int().positive(),
})

export type AgeVerificationClaim = z.infer<typeof AgeVerificationClaimSchema>

export const SaveProgressSchema = z.object({
  positionSec: z.number().int().min(0),
  completed: z.boolean().optional(),
})

export type SaveProgressInput = z.infer<typeof SaveProgressSchema>

export const PlaybackRenditionSchema = z.object({
  name: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
})

/** 포인트 제도가 켜져 있을 때만 온다. 없으면 모두 열려 있다. */
export const PlaybackAccessSchema = z.object({
  isOpen: z.boolean(),
  /** 열지 않은 회차에서 보여 줄 앞부분. 열려 있으면 `null`. */
  previewSec: z.number().int().positive().nullable(),
  /** 고를 수 있는 화질의 짧은 변. 제한이 없으면 `null`. */
  maxQuality: z.number().int().positive().nullable(),
  canDownload: z.boolean(),
})

export const PlaybackResponseSchema = z.object({
  episodeId: z.string(),
  masterUrl: z.string().url(),
  posterUrl: z.string().url().optional(),
  spriteUrl: z.string().url().optional(),
  spriteVttUrl: z.string().url().optional(),
  durationSec: z.number().int().positive(),
  startAtSec: z.number().int().min(0),
  renditions: z.array(PlaybackRenditionSchema),
  /** 영상에서 말하는 언어. 알아듣는 시청자에게는 자막을 켜 두지 않는다. */
  spokenLanguage: z.string(),
  subtitles: z.array(SubtitleTrackResponseSchema),
  access: PlaybackAccessSchema.optional(),
})

export type PlaybackAccess = z.infer<typeof PlaybackAccessSchema>
export type PlaybackResponse = z.infer<typeof PlaybackResponseSchema>
