import { CREATOR_SURVEY_OPTIONS, CreatorSurveySchema } from '@aidream/core'
import { describe, expect, it } from 'vitest'

import {
  CREATOR_SURVEY_QUESTIONS,
  EMPTY_CREATOR_SURVEY_ANSWERS,
  creatorSurveyAnswerLabels,
  creatorSurveyPayload,
  toggleCreatorSurveyAnswer,
  type CreatorSurveyQuestion,
} from './creator-survey'

function question(key: CreatorSurveyQuestion['key']): CreatorSurveyQuestion {
  const found = CREATOR_SURVEY_QUESTIONS.find((item) => item.key === key)
  if (found === undefined) throw new Error(`unknown question: ${key}`)
  return found
}

describe('창작자 설문 문항', () => {
  it('화면 문항과 선택지가 검증 스키마의 코드값과 같은 순서로 맞는다', () => {
    expect(CREATOR_SURVEY_QUESTIONS.map((item) => item.key)).toEqual(
      Object.keys(CREATOR_SURVEY_OPTIONS),
    )
    for (const item of CREATOR_SURVEY_QUESTIONS) {
      const values: readonly string[] = item.options.map(
        (option) => option.value,
      )
      expect(values).toEqual([...CREATOR_SURVEY_OPTIONS[item.key]])
      expect(new Set(item.options.map((option) => option.label)).size).toBe(
        item.options.length,
      )
      if ('exclusive' in item) expect(values).toContain(item.exclusive)
    }
  })

  it('복수 선택은 고른 값을 더하고 다시 누르면 뺀다', () => {
    const participation = question('participation')
    const once = toggleCreatorSurveyAnswer(
      EMPTY_CREATOR_SURVEY_ANSWERS,
      participation,
      'PUBLISH',
    )
    const twice = toggleCreatorSurveyAnswer(once, participation, 'CONTEST')
    expect(twice.participation).toEqual(['PUBLISH', 'CONTEST'])
    expect(
      toggleCreatorSurveyAnswer(twice, participation, 'PUBLISH').participation,
    ).toEqual(['CONTEST'])
    expect(EMPTY_CREATOR_SURVEY_ANSWERS.participation).toEqual([])
  })

  it("'어떤 조건이어도 어렵다'는 다른 조건과 함께 남지 않는다", () => {
    const conditions = question('exclusiveConditions')
    const picked = toggleCreatorSurveyAnswer(
      toggleCreatorSurveyAnswer(
        EMPTY_CREATOR_SURVEY_ANSWERS,
        conditions,
        'MINIMUM_GUARANTEE',
      ),
      conditions,
      'MAIN_EXPOSURE',
    )
    const refused = toggleCreatorSurveyAnswer(
      picked,
      conditions,
      'NOT_POSSIBLE',
    )
    expect(refused.exclusiveConditions).toEqual(['NOT_POSSIBLE'])
    expect(
      toggleCreatorSurveyAnswer(refused, conditions, 'VIEWING_DATA')
        .exclusiveConditions,
    ).toEqual(['VIEWING_DATA'])
  })

  it('하나 선택은 마지막으로 고른 값만 남긴다', () => {
    const price = question('episodePrice')
    const first = toggleCreatorSurveyAnswer(
      EMPTY_CREATOR_SURVEY_ANSWERS,
      price,
      'KRW_100',
    )
    expect(
      toggleCreatorSurveyAnswer(first, price, 'KRW_500').episodePrice,
    ).toEqual(['KRW_500'])
  })

  it('하나 선택에서 고른 값을 다시 누르면 답이 비워진다', () => {
    const period = question('exclusivePeriod')
    const picked = toggleCreatorSurveyAnswer(
      EMPTY_CREATOR_SURVEY_ANSWERS,
      period,
      'MONTHS_1',
    )
    const cleared = toggleCreatorSurveyAnswer(picked, period, 'MONTHS_1')
    expect(cleared.exclusivePeriod).toEqual([])
    expect(creatorSurveyPayload(cleared)).toBeUndefined()
  })

  it('고른 답만 제출 본문으로 만들고 스키마 검증을 통과한다', () => {
    expect(creatorSurveyPayload(EMPTY_CREATOR_SURVEY_ANSWERS)).toBeUndefined()
    const payload = creatorSurveyPayload({
      ...EMPTY_CREATOR_SURVEY_ANSWERS,
      participation: ['PUBLISH', 'PAID_EPISODES'],
      episodePrice: ['KRW_300'],
      revenueShare: ['SHARE_90_PLUS'],
    })
    expect(payload).toEqual({
      participation: ['PUBLISH', 'PAID_EPISODES'],
      episodePrice: 'KRW_300',
      revenueShare: 'SHARE_90_PLUS',
    })
    expect(CreatorSurveySchema.parse(payload)).toEqual(payload)
  })

  it('화면 상태와 저장된 설문을 모두 문항 순서의 한국어 라벨로 바꾼다', () => {
    expect(creatorSurveyAnswerLabels(null)).toEqual([])
    expect(creatorSurveyAnswerLabels(EMPTY_CREATOR_SURVEY_ANSWERS)).toEqual([])
    expect(
      creatorSurveyAnswerLabels({
        ...EMPTY_CREATOR_SURVEY_ANSWERS,
        exclusivePeriod: ['WEEKS_2'],
        participation: ['CONTEST', 'PUBLISH'],
      }),
    ).toEqual([
      {
        key: 'participation',
        title: '참여 의향',
        labels: ['ilog에 작품 공개', '공모전 참가'],
      },
      {
        key: 'exclusivePeriod',
        title: '받아들일 수 있는 독점 기간',
        labels: ['2주'],
      },
    ])
    expect(
      creatorSurveyAnswerLabels({
        episodePrice: 'NO_PAID',
        exclusiveConditions: ['NOT_POSSIBLE'],
      }),
    ).toEqual([
      {
        key: 'episodePrice',
        title: '한 회차의 알맞은 가격',
        labels: ['유료는 어렵다'],
      },
      {
        key: 'exclusiveConditions',
        title: '선공개·단독 공개에 필요한 조건',
        labels: ['어떤 조건이어도 어렵다'],
      },
    ])
  })
})
