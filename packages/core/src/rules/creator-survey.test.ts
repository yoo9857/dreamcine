import { describe, expect, it } from 'vitest'

import { CREATOR_SURVEY_OPTIONS } from '../schemas/creator-application.schema.js'
import { summarizeCreatorSurveys } from './creator-survey.js'

describe('summarizeCreatorSurveys', () => {
  it('응답이 없으면 모든 선택지를 0건으로 채운다', () => {
    const summary = summarizeCreatorSurveys([])
    expect(summary.respondents).toBe(0)
    for (const [key, options] of Object.entries(CREATOR_SURVEY_OPTIONS)) {
      const question =
        summary.questions[key as keyof typeof CREATOR_SURVEY_OPTIONS]
      expect(question.answered).toBe(0)
      expect(Object.keys(question.counts)).toEqual([...options])
      expect(Object.values(question.counts).every((count) => count === 0)).toBe(
        true,
      )
    }
  })

  it('문항별 응답 수와 선택지별 건수를 따로 센다', () => {
    const summary = summarizeCreatorSurveys([
      {
        participation: ['PUBLISH', 'CONTEST'],
        seasonPrice: 'KRW_4900',
        earlyAccessPeriod: 'NONE',
      },
      { participation: ['PUBLISH'], seasonPrice: 'KRW_4900' },
      { seasonPrice: 'NO_PAID', revenueShare: 'SHARE_70' },
    ])

    expect(summary.respondents).toBe(3)
    expect(summary.questions.participation).toEqual({
      answered: 2,
      counts: { PUBLISH: 2, CONTEST: 1, EXCLUSIVE_TALKS: 0, PAID_EPISODES: 0 },
    })
    expect(summary.questions.seasonPrice.answered).toBe(3)
    expect(summary.questions.seasonPrice.counts).toMatchObject({
      KRW_4900: 2,
      NO_PAID: 1,
      KRW_2900: 0,
    })
    expect(summary.questions.earlyAccessConditions.answered).toBe(0)
    expect(summary.questions.earlyAccessPeriod).toMatchObject({
      answered: 1,
      counts: { NONE: 1 },
    })
    expect(summary.questions.revenueShare.counts.SHARE_70).toBe(1)
  })

  it('답이 하나도 없는 설문은 응답자로 세지 않는다', () => {
    const summary = summarizeCreatorSurveys([
      {},
      { participation: [], earlyAccessConditions: [] },
      { earlyAccessConditions: ['NOT_POSSIBLE'] },
    ])
    expect(summary.respondents).toBe(1)
    expect(summary.questions.participation.answered).toBe(0)
    expect(summary.questions.earlyAccessConditions).toMatchObject({
      answered: 1,
      counts: { NOT_POSSIBLE: 1, MINIMUM_GUARANTEE: 0 },
    })
  })
})
