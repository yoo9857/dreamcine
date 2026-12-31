import {
  CREATOR_SURVEY_OPTIONS,
  type CreatorSurvey,
  type CreatorSurveyQuestionKey,
} from '../schemas/creator-application.schema.js'

export interface CreatorSurveySummary {
  /** 한 문항이라도 답한 지원서 수 */
  readonly respondents: number
  readonly questions: Readonly<
    Record<
      CreatorSurveyQuestionKey,
      {
        /** 이 문항에 답한 지원서 수 */
        readonly answered: number
        /** 선택지 코드값 → 선택한 지원서 수. 고르지 않은 선택지도 0 으로 채운다. */
        readonly counts: Readonly<Record<string, number>>
      }
    >
  >
}

function summarizeQuestion(
  key: CreatorSurveyQuestionKey,
  surveys: readonly CreatorSurvey[],
): CreatorSurveySummary['questions'][CreatorSurveyQuestionKey] {
  const counts: Record<string, number> = Object.fromEntries(
    CREATOR_SURVEY_OPTIONS[key].map((option) => [option, 0]),
  )
  let answered = 0
  for (const survey of surveys) {
    const answer = survey[key]
    const selected =
      answer === undefined ? [] : typeof answer === 'string' ? [answer] : answer
    if (selected.length === 0) continue
    answered += 1
    for (const option of selected) counts[option] = (counts[option] ?? 0) + 1
  }
  return { answered, counts }
}

/** 문항별 응답 수와 선택지별 건수. 복수 선택 문항은 건수 합이 응답 수보다 클 수 있다. */
export function summarizeCreatorSurveys(
  surveys: readonly CreatorSurvey[],
): CreatorSurveySummary {
  const answeredSurveys = surveys.filter((survey) =>
    Object.values(survey).some(
      (answer) => answer !== undefined && answer.length > 0,
    ),
  )
  return {
    respondents: answeredSurveys.length,
    questions: {
      participation: summarizeQuestion('participation', answeredSurveys),
      seasonPrice: summarizeQuestion('seasonPrice', answeredSurveys),
      earlyAccessConditions: summarizeQuestion(
        'earlyAccessConditions',
        answeredSurveys,
      ),
      earlyAccessPeriod: summarizeQuestion(
        'earlyAccessPeriod',
        answeredSurveys,
      ),
      revenueShare: summarizeQuestion('revenueShare', answeredSurveys),
    },
  }
}
