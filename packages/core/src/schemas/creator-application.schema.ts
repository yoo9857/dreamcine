import { z } from 'zod'

import { EmailSchema, sanitizeText } from './auth.schema.js'

export const CREATOR_TRACKS = [
  'DIRECTOR',
  'WRITER',
  'AI_VISUAL',
  'PRODUCER',
  'OTHER',
] as const

export const CREATOR_REFERRAL_SOURCES = [
  'INSTAGRAM',
  'NAVER',
  'FACEBOOK',
  'X',
  'YOUTUBE',
  'OTHER_SOCIAL',
  'FRIEND',
  'OTHER',
] as const

/**
 * 지원서 설문(선택) 코드값. DB JSONB 에 그대로 저장되므로 값을 바꾸지 않는다.
 * 문항의 뜻이 달라지면 새 키를 쓴다. 2026-12-31 에 회차 가격·독점 문항(episodePrice,
 * exclusiveConditions, exclusivePeriod)을 시즌 가격·선공개로 바꿨고, 옛 키의 답은 읽지 않는다.
 */
export const CREATOR_SURVEY_PARTICIPATION = [
  'PUBLISH',
  'CONTEST',
  'EXCLUSIVE_TALKS',
  'PAID_EPISODES',
] as const

export const CREATOR_SURVEY_SEASON_PRICES = [
  'KRW_2900',
  'KRW_4900',
  'KRW_6900',
  'KRW_9900_PLUS',
  'NO_PAID',
] as const

export const CREATOR_SURVEY_EARLY_ACCESS_CONDITIONS = [
  'MINIMUM_GUARANTEE',
  'HIGHER_REVENUE_SHARE',
  'MAIN_EXPOSURE',
  'PRODUCTION_TOOLS',
  'VIEWING_DATA',
  'NOT_POSSIBLE',
] as const

export const CREATOR_SURVEY_EARLY_ACCESS_PERIODS = [
  'NONE',
  'WEEKS_1',
  'WEEKS_2',
  'MONTHS_1',
  'MONTHS_3_PLUS',
] as const

export const CREATOR_SURVEY_REVENUE_SHARES = [
  'SHARE_50',
  'SHARE_60',
  'SHARE_70',
  'SHARE_80',
  'SHARE_90_PLUS',
] as const

/** 문항 키 → 선택지 코드값. 화면 라벨과 집계가 이 순서를 따른다. */
export const CREATOR_SURVEY_OPTIONS = {
  participation: CREATOR_SURVEY_PARTICIPATION,
  seasonPrice: CREATOR_SURVEY_SEASON_PRICES,
  earlyAccessConditions: CREATOR_SURVEY_EARLY_ACCESS_CONDITIONS,
  earlyAccessPeriod: CREATOR_SURVEY_EARLY_ACCESS_PERIODS,
  revenueShare: CREATOR_SURVEY_REVENUE_SHARES,
} as const

export type CreatorSurveyQuestionKey = keyof typeof CREATOR_SURVEY_OPTIONS

/** 복수 선택: 선택지 수를 넘는 입력은 거부하고, 중복을 없앤 뒤 정의 순서로 정렬한다. */
function multipleChoice<const T extends readonly [string, ...string[]]>(
  options: T,
) {
  return z
    .array(z.enum(options))
    .max(options.length)
    .transform((selected) =>
      [...new Set(selected)].sort(
        (left, right) => options.indexOf(left) - options.indexOf(right),
      ),
    )
}

const CreatorSurveyAnswersSchema = z.object({
  participation: multipleChoice(CREATOR_SURVEY_PARTICIPATION).optional(),
  seasonPrice: z.enum(CREATOR_SURVEY_SEASON_PRICES).optional(),
  earlyAccessConditions: multipleChoice(
    CREATOR_SURVEY_EARLY_ACCESS_CONDITIONS,
  ).optional(),
  earlyAccessPeriod: z.enum(CREATOR_SURVEY_EARLY_ACCESS_PERIODS).optional(),
  revenueShare: z.enum(CREATOR_SURVEY_REVENUE_SHARES).optional(),
})

/** 설문 답. 저장할 때는 답한 문항만 담고, 아무것도 답하지 않으면 저장하지 않는다. */
export type CreatorSurvey = z.infer<typeof CreatorSurveyAnswersSchema>

export const CreatorSurveySchema = CreatorSurveyAnswersSchema.transform(
  (answers): CreatorSurvey | undefined => {
    const survey: CreatorSurvey = {
      ...(answers.participation === undefined ||
      answers.participation.length === 0
        ? {}
        : { participation: answers.participation }),
      ...(answers.seasonPrice === undefined
        ? {}
        : { seasonPrice: answers.seasonPrice }),
      ...(answers.earlyAccessConditions === undefined ||
      answers.earlyAccessConditions.length === 0
        ? {}
        : { earlyAccessConditions: answers.earlyAccessConditions }),
      ...(answers.earlyAccessPeriod === undefined
        ? {}
        : { earlyAccessPeriod: answers.earlyAccessPeriod }),
      ...(answers.revenueShare === undefined
        ? {}
        : { revenueShare: answers.revenueShare }),
    }
    return Object.keys(survey).length === 0 ? undefined : survey
  },
)

/** DB 에 저장된 JSON 을 다시 검증한다. 비었거나 형식이 어긋나면 null. */
export function parseCreatorSurvey(value: unknown): CreatorSurvey | null {
  const parsed = CreatorSurveySchema.safeParse(value)
  return parsed.success ? (parsed.data ?? null) : null
}

const PublicUrlSchema = z
  .string()
  .trim()
  .url()
  .max(500)
  .refine(
    (value) =>
      value.toLowerCase().startsWith('https://') ||
      value.toLowerCase().startsWith('http://'),
    { message: 'URL must use http or https' },
  )

const OptionalPublicUrlSchema = z
  .union([PublicUrlSchema, z.literal('')])
  .transform((value) => (value === '' ? undefined : value))

const OptionalTextSchema = z
  .string()
  .transform(sanitizeText)
  .pipe(z.string().max(1200))
  .transform((value) => (value === '' ? undefined : value))

export const CreateCreatorApplicationSchema = z
  .object({
    displayName: z
      .string()
      .transform(sanitizeText)
      .pipe(z.string().min(2).max(80)),
    email: EmailSchema.pipe(z.string().max(254)),
    track: z.enum(CREATOR_TRACKS).optional(),
    referralSource: z.enum(CREATOR_REFERRAL_SOURCES).optional(),
    portfolioUrl: PublicUrlSchema,
    additionalPortfolioUrls: z.array(PublicUrlSchema).max(2).optional(),
    socialUrl: OptionalPublicUrlSchema.optional(),
    experience: OptionalTextSchema.optional(),
    pitch: z
      .string()
      .transform(sanitizeText)
      .pipe(z.string().min(40).max(2000)),
    survey: CreatorSurveySchema.optional(),
    privacyConsent: z.literal(true),
    companyWebsite: z.literal('').optional(),
  })
  .refine(
    (input) => input.referralSource !== undefined || input.track !== undefined,
    {
      path: ['referralSource'],
      message: 'Select a referral source',
    },
  )

export type CreatorTrack = (typeof CREATOR_TRACKS)[number]
export type CreateCreatorApplicationInput = z.infer<
  typeof CreateCreatorApplicationSchema
>
