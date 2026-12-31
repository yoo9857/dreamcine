import { describe, expect, it } from 'vitest'

import {
  CREATOR_SURVEY_OPTIONS,
  CreateCreatorApplicationSchema,
  CreatorSurveySchema,
  parseCreatorSurvey,
} from './creator-application.schema.js'

const validApplication = {
  displayName: '  김로그  ',
  email: 'CREATOR@EXAMPLE.COM',
  track: 'DIRECTOR',
  portfolioUrl: 'https://example.com/portfolio',
  socialUrl: '',
  experience: '',
  pitch:
    '기억을 사고파는 도시에서 자신의 마지막 기억을 지키려는 인물의 이야기를 만들고 싶습니다.',
  privacyConsent: true,
} as const

describe('CreateCreatorApplicationSchema', () => {
  it('지원 분야 없이 유입 경로만으로 접수한다', () => {
    const input = { ...validApplication, track: undefined }
    const parsed = CreateCreatorApplicationSchema.parse({
      ...input,
      referralSource: 'INSTAGRAM',
    })
    expect(parsed.track).toBeUndefined()
    expect(parsed.referralSource).toBe('INSTAGRAM')
  })

  it('유입 경로 누락과 알 수 없는 값은 거부한다', () => {
    const input = { ...validApplication, track: undefined }
    expect(CreateCreatorApplicationSchema.safeParse(input).success).toBe(false)
    expect(
      CreateCreatorApplicationSchema.safeParse({
        ...input,
        referralSource: 'FAKE_SOCIAL',
      }).success,
    ).toBe(false)
  })
  it('지원 내용을 정규화하고 빈 선택 항목을 제거한다', () => {
    expect(CreateCreatorApplicationSchema.parse(validApplication)).toEqual({
      ...validApplication,
      displayName: '김로그',
      email: 'creator@example.com',
      socialUrl: undefined,
      experience: undefined,
    })
  })

  it('외부 프로토콜과 짧은 피치를 거부한다', () => {
    expect(
      CreateCreatorApplicationSchema.safeParse({
        ...validApplication,
        portfolioUrl: 'javascript:alert(1)',
        pitch: '짧은 소개',
      }).success,
    ).toBe(false)
  })

  it('대표 링크와 추가 작품 링크 2개를 함께 검증하고 보존한다', () => {
    const additionalPortfolioUrls = [
      'https://vimeo.com/123',
      'https://example.com/film',
    ]
    expect(
      CreateCreatorApplicationSchema.parse({
        ...validApplication,
        additionalPortfolioUrls,
      }).additionalPortfolioUrls,
    ).toEqual(additionalPortfolioUrls)
  })

  it.each([
    ['https://example.com/1', 'https://example.com/2', 'https://example.com/3'],
    ['javascript:alert(1)'],
    ['https://example.com/' + 'a'.repeat(500)],
  ])(
    '추가 작품 링크의 개수·프로토콜·길이를 제한한다: %s',
    (...additionalPortfolioUrls) => {
      expect(
        CreateCreatorApplicationSchema.safeParse({
          ...validApplication,
          additionalPortfolioUrls,
        }).success,
      ).toBe(false)
    },
  )

  it('개인정보 동의가 없으면 거부한다', () => {
    expect(
      CreateCreatorApplicationSchema.safeParse({
        ...validApplication,
        privacyConsent: false,
      }).success,
    ).toBe(false)
  })

  it('자동 입력 봇의 숨은 필드를 거부한다', () => {
    expect(
      CreateCreatorApplicationSchema.safeParse({
        ...validApplication,
        companyWebsite: 'https://spam.example.com',
      }).success,
    ).toBe(false)
  })
})

describe('지원서 설문(선택)', () => {
  const fullSurvey = {
    participation: ['PUBLISH', 'PAID_EPISODES'],
    seasonPrice: 'KRW_4900',
    earlyAccessConditions: ['MINIMUM_GUARANTEE', 'MAIN_EXPOSURE'],
    earlyAccessPeriod: 'MONTHS_1',
    revenueShare: 'SHARE_70',
  } as const

  it('설문 없이 제출한 기존 요청은 그대로 통과하고 survey 를 만들지 않는다', () => {
    const parsed = CreateCreatorApplicationSchema.parse(validApplication)
    expect(parsed.survey).toBeUndefined()
  })

  it('다섯 문항의 답을 그대로 보존한다', () => {
    expect(
      CreateCreatorApplicationSchema.parse({
        ...validApplication,
        survey: fullSurvey,
      }).survey,
    ).toEqual(fullSurvey)
  })

  it('일부 문항만 답해도 받고, 답한 문항만 남긴다', () => {
    const survey = CreatorSurveySchema.parse({
      seasonPrice: 'NO_PAID',
      participation: [],
    })
    expect(survey).toEqual({ seasonPrice: 'NO_PAID' })
    expect(Object.keys(survey ?? {})).toEqual(['seasonPrice'])
  })

  it('복수 선택의 중복을 없애고 정의된 순서로 정렬한다', () => {
    expect(
      CreatorSurveySchema.parse({
        participation: ['PAID_EPISODES', 'PUBLISH', 'PAID_EPISODES'],
        earlyAccessConditions: ['NOT_POSSIBLE', 'MINIMUM_GUARANTEE'],
      }),
    ).toEqual({
      participation: ['PUBLISH', 'PAID_EPISODES'],
      earlyAccessConditions: ['MINIMUM_GUARANTEE', 'NOT_POSSIBLE'],
    })
  })

  it.each([
    [{ participation: ['PUBLISH', 'FREE_MONEY'] }],
    [{ seasonPrice: 'KRW_1' }],
    [{ earlyAccessConditions: ['ANYTHING'] }],
    [{ earlyAccessPeriod: 'YEARS_10' }],
    [{ revenueShare: 'SHARE_100' }],
    [{ seasonPrice: ['KRW_2900', 'KRW_4900'] }],
    [{ participation: 'PUBLISH' }],
  ])('정의되지 않은 값과 어긋난 형식을 거부한다: %j', (survey) => {
    expect(CreatorSurveySchema.safeParse(survey).success).toBe(false)
    expect(
      CreateCreatorApplicationSchema.safeParse({
        ...validApplication,
        survey,
      }).success,
    ).toBe(false)
  })

  it('복수 선택은 선택지 수를 넘는 입력을 거부한다', () => {
    const participation = CREATOR_SURVEY_OPTIONS.participation
    expect(
      CreatorSurveySchema.safeParse({ participation: [...participation] })
        .success,
    ).toBe(true)
    expect(
      CreatorSurveySchema.safeParse({
        participation: [...participation, 'PUBLISH'],
      }).success,
    ).toBe(false)
    expect(
      CreatorSurveySchema.safeParse({
        earlyAccessConditions: Array.from({ length: 7 }, () => 'MAIN_EXPOSURE'),
      }).success,
    ).toBe(false)
  })

  it('아무것도 고르지 않은 설문은 저장할 값이 없다', () => {
    expect(CreatorSurveySchema.parse({})).toBeUndefined()
    expect(
      CreateCreatorApplicationSchema.parse({
        ...validApplication,
        survey: { participation: [], earlyAccessConditions: [] },
      }).survey,
    ).toBeUndefined()
  })

  it('정의되지 않은 문항 키는 저장 대상에서 뺀다', () => {
    expect(
      CreatorSurveySchema.parse({ revenueShare: 'SHARE_80', note: '<b>x</b>' }),
    ).toEqual({ revenueShare: 'SHARE_80' })
  })

  it('저장된 JSON 을 다시 읽을 때 빈 값과 어긋난 값은 null 로 본다', () => {
    expect(parseCreatorSurvey(fullSurvey)).toEqual(fullSurvey)
    expect(parseCreatorSurvey(null)).toBeNull()
    expect(parseCreatorSurvey({})).toBeNull()
    expect(parseCreatorSurvey({ seasonPrice: 'KRW_1' })).toBeNull()
    // 2026-12-31 이전 문항(회차 가격·독점)의 답은 버리고, 그대로인 문항만 읽는다.
    expect(
      parseCreatorSurvey({
        participation: ['PUBLISH'],
        episodePrice: 'KRW_300',
        exclusivePeriod: 'MONTHS_6_PLUS',
      }),
    ).toEqual({ participation: ['PUBLISH'] })
    expect(parseCreatorSurvey('KRW_2900')).toBeNull()
  })
})
