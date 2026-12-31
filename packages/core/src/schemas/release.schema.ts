import { z } from 'zod'

import { AgeRating, EpisodeStatus, WorkType } from '../enums.js'

import { CreateEpisodeSchema } from './episode.schema.js'

/**
 * 영상 한 편을 한 번에 내보내는 계약.
 *
 * 예전에는 작품 만들기 → 회차 만들기 → 공개가 각각 다른 요청이었고, 사용자도
 * 그 순서를 그대로 밟아야 했다. 화면이 묻는 것은 "어떤 영상인가" 하나이므로
 * 나누어진 저장 순서는 서버가 감당한다.
 */
export const ReleaseTargetSchema = z.discriminatedUnion('kind', [
  /** 이 영상 하나로 완결. 작품 이름은 영상 제목과 같다. */
  z.object({ kind: z.literal('SINGLE'), workType: z.enum(WorkType) }),
  /** 이미 있는 작품의 다음 회차. 번호는 서버가 붙인다. */
  z.object({ kind: z.literal('SERIES'), seriesId: z.string().min(1) }),
  /** 새 시리즈의 1화. */
  z.object({
    kind: z.literal('NEW_SERIES'),
    title: z.string().trim().min(1).max(120),
  }),
])

export const ReleaseVideoSchema = z.object({
  assetId: z.string().min(1),
  target: ReleaseTargetSchema,
  title: CreateEpisodeSchema.shape.title,
  description: CreateEpisodeSchema.shape.description,
  aiDisclosure: CreateEpisodeSchema.shape.aiDisclosure,
  ageRating: z.enum(AgeRating),
  tags: CreateEpisodeSchema.shape.tags,
  /** 외국어 영상이면 말하는 언어. 있으면 한국어 자막을 맡긴다. */
  subtitle: CreateEpisodeSchema.shape.subtitle,
  /** 브라우저가 고른 대표 장면. 없으면 변환기가 뽑은 장면을 쓴다. */
  cover: z.string().max(1_400_000).optional(),
  visibility: z.enum(['PUBLIC', 'PRIVATE']),
})

export const ReleaseVideoResultSchema = z.object({
  episodeId: z.string(),
  seriesId: z.string(),
  number: z.number().int().min(1),
  /** 변환 중에 공개를 누르면 `SCHEDULED` 다. 변환이 끝나면 워커가 공개한다. */
  status: z.enum(EpisodeStatus),
})

export type ReleaseTarget = z.infer<typeof ReleaseTargetSchema>
export type ReleaseVideoInput = z.infer<typeof ReleaseVideoSchema>
export type ReleaseVideoResult = z.infer<typeof ReleaseVideoResultSchema>
