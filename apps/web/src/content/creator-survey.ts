import type { CreatorSurvey, CreatorSurveyQuestionKey } from '@aidream/core'

export interface CreatorSurveyQuestion {
  readonly key: CreatorSurveyQuestionKey
  readonly title: string
  /** 복수 선택이면 checkbox, 아니면 radio */
  readonly multiple: boolean
  /** 고르면 같은 문항의 다른 답을 지우는 선택지 */
  readonly exclusive?: string
  readonly options: readonly {
    readonly value: string
    readonly label: string
  }[]
}

export const CREATOR_SURVEY_NOTICE =
  '선택 사항입니다. 답변은 서비스 설계와 통계에만 쓰며 지원 결과에 영향을 주지 않습니다.'

/** 코드값은 packages/core 의 CREATOR_SURVEY_OPTIONS 와 같은 순서여야 한다. */
export const CREATOR_SURVEY_QUESTIONS = [
  {
    key: 'participation',
    title: '참여 의향',
    multiple: true,
    options: [
      { value: 'PUBLISH', label: 'ilog에 작품 공개' },
      { value: 'CONTEST', label: '공모전 참가' },
      { value: 'EXCLUSIVE_TALKS', label: '선공개·단독 공개 협의' },
      { value: 'PAID_EPISODES', label: '유료 회차 판매 참여' },
    ],
  },
  {
    key: 'episodePrice',
    title: '한 회차의 알맞은 가격',
    multiple: false,
    options: [
      { value: 'KRW_100', label: '100원' },
      { value: 'KRW_300', label: '300원' },
      { value: 'KRW_500', label: '500원' },
      { value: 'KRW_700_PLUS', label: '700원 이상' },
      { value: 'NO_PAID', label: '유료는 어렵다' },
    ],
  },
  {
    key: 'exclusiveConditions',
    title: '선공개·단독 공개에 필요한 조건',
    multiple: true,
    exclusive: 'NOT_POSSIBLE',
    options: [
      { value: 'MINIMUM_GUARANTEE', label: '최소 보장 금액' },
      { value: 'HIGHER_REVENUE_SHARE', label: '높은 수익 배분' },
      { value: 'MAIN_EXPOSURE', label: '메인 노출' },
      { value: 'PRODUCTION_TOOLS', label: '제작 도구 지원' },
      { value: 'VIEWING_DATA', label: '시청 자료 제공' },
      { value: 'NOT_POSSIBLE', label: '어떤 조건이어도 어렵다' },
    ],
  },
  {
    key: 'exclusivePeriod',
    title: '받아들일 수 있는 독점 기간',
    multiple: false,
    options: [
      { value: 'NONE', label: '독점은 안 한다' },
      { value: 'WEEKS_2', label: '2주' },
      { value: 'MONTHS_1', label: '1개월' },
      { value: 'MONTHS_3', label: '3개월' },
      { value: 'MONTHS_6_PLUS', label: '6개월 이상' },
    ],
  },
  {
    key: 'revenueShare',
    title: '참여할 만한 창작자 수익 몫',
    multiple: false,
    options: [
      { value: 'SHARE_50', label: '50%' },
      { value: 'SHARE_60', label: '60%' },
      { value: 'SHARE_70', label: '70%' },
      { value: 'SHARE_80', label: '80%' },
      { value: 'SHARE_90_PLUS', label: '90% 이상' },
    ],
  },
] as const satisfies readonly CreatorSurveyQuestion[]

/** 화면 상태. 문항마다 고른 코드값 목록이며 하나 선택 문항은 0~1개다. */
export type CreatorSurveyAnswers = Readonly<
  Record<CreatorSurveyQuestionKey, readonly string[]>
>

export const EMPTY_CREATOR_SURVEY_ANSWERS: CreatorSurveyAnswers = {
  participation: [],
  episodePrice: [],
  exclusiveConditions: [],
  exclusivePeriod: [],
  revenueShare: [],
}

/** 선택지를 눌렀을 때의 다음 상태. 고른 것을 다시 누르면 하나 선택 문항도 답이 비워진다. */
export function toggleCreatorSurveyAnswer(
  answers: CreatorSurveyAnswers,
  question: CreatorSurveyQuestion,
  value: string,
): CreatorSurveyAnswers {
  const current = answers[question.key]
  if (!question.multiple)
    return {
      ...answers,
      [question.key]: current.includes(value) ? [] : [value],
    }
  if (current.includes(value))
    return {
      ...answers,
      [question.key]: current.filter((item) => item !== value),
    }
  return {
    ...answers,
    [question.key]:
      value === question.exclusive
        ? [value]
        : [...current.filter((item) => item !== question.exclusive), value],
  }
}

/** 제출 본문의 survey. 아무것도 고르지 않았으면 undefined 라 본문에서 빠진다. */
export function creatorSurveyPayload(
  answers: CreatorSurveyAnswers,
): Record<string, string | readonly string[]> | undefined {
  const entries = CREATOR_SURVEY_QUESTIONS.flatMap(
    (question): [string, string | readonly string[]][] => {
      const selected = answers[question.key]
      const first = selected[0]
      if (first === undefined) return []
      return [[question.key, question.multiple ? selected : first]]
    },
  )
  return entries.length === 0 ? undefined : Object.fromEntries(entries)
}

/** 답한 문항만 문항 순서대로, 한국어 라벨로 바꾼다. */
export function creatorSurveyAnswerLabels(
  answers: CreatorSurveyAnswers | CreatorSurvey | null,
): readonly {
  key: CreatorSurveyQuestionKey
  title: string
  labels: string[]
}[] {
  if (answers === null) return []
  return CREATOR_SURVEY_QUESTIONS.flatMap((question) => {
    const answer = answers[question.key]
    const selected: readonly string[] =
      answer === undefined ? [] : typeof answer === 'string' ? [answer] : answer
    const labels = question.options
      .filter((option) => selected.includes(option.value))
      .map((option) => option.label)
    return labels.length === 0
      ? []
      : [{ key: question.key, title: question.title, labels }]
  })
}
