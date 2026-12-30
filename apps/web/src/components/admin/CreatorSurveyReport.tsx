import type { CreatorSurvey, CreatorSurveySummary } from '@aidream/core'
import React from 'react'

import {
  CREATOR_SURVEY_QUESTIONS,
  creatorSurveyAnswerLabels,
} from '@/src/content/creator-survey'

/**
 * 현재 모집의 문항별 선택지 집계. 유입 경로 KPI 바로 아래에 둔다.
 * 위에 전체·응답·응답률, 아래에 문항마다 가로 막대 목록을 2열로 놓는다.
 * 선택지는 정의한 순서 그대로이고 0건은 흐리게 보인다.
 */
export function CreatorSurveySummaryPanel({
  summary,
  total,
}: {
  summary: CreatorSurveySummary
  /** 현재 모집의 전체 지원서 수 */
  total: number
}) {
  const rate = total === 0 ? 0 : (summary.respondents / total) * 100
  return (
    <section
      className="admin-panel admin-management-panel"
      aria-label="창작자 설문 집계"
    >
      <header className="admin-management-header">
        <div>
          <strong>창작자 설문</strong>
          <span>
            현재 모집 · 미응답 {Math.max(total - summary.respondents, 0)}건
          </span>
        </div>
      </header>
      <dl className="admin-survey-stats">
        <div>
          <dt>전체</dt>
          <dd>
            {total}
            <small>건</small>
          </dd>
        </div>
        <div>
          <dt>응답</dt>
          <dd>
            {summary.respondents}
            <small>건</small>
          </dd>
        </div>
        <div>
          <dt>응답률</dt>
          <dd>
            {rate.toFixed(0)}
            <small>%</small>
          </dd>
        </div>
      </dl>
      <p className="admin-survey-note">
        모든 문항이 선택 사항이라 문항마다 응답 수가 다릅니다. 비율은 그 문항에
        답한 지원서 기준이며, 복수 선택 문항은 합이 100%를 넘을 수 있습니다.
        같은 이메일의 재제출은 1건으로 집계하고, 검색·상태 필터와 관계없이 현재
        모집 전체를 표시합니다.
      </p>
      <div className="admin-survey-grid">
        {CREATOR_SURVEY_QUESTIONS.map((question) => {
          const { answered, counts } = summary.questions[question.key]
          return (
            <section
              className="admin-survey-question"
              key={question.key}
              aria-label={`${question.title} 집계`}
            >
              <h2>
                {question.title}
                <small>
                  {question.multiple ? '복수 선택' : '하나 선택'} · 응답{' '}
                  {answered}건
                </small>
              </h2>
              <ul>
                {question.options.map(({ value, label }) => {
                  const count = counts[value] ?? 0
                  const percent = answered === 0 ? 0 : (count / answered) * 100
                  return (
                    <li key={value} data-zero={count === 0}>
                      <span title={label}>{label}</span>
                      <meter
                        min={0}
                        max={100}
                        value={percent}
                        aria-label={`${question.title} · ${label} 선택 비율`}
                      />
                      <strong>
                        {count}건 <small>{percent.toFixed(1)}%</small>
                      </strong>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </section>
  )
}

/** 지원서 한 건의 설문 답. 한 줄에 칩으로 놓고, 답이 없으면 미응답으로 적는다. */
export function CreatorSurveyAnswerList({
  survey,
}: {
  survey: CreatorSurvey | null
}) {
  const answers = creatorSurveyAnswerLabels(survey)
  if (answers.length === 0)
    return (
      <small className="admin-application-survey-empty">설문: 미응답</small>
    )
  return (
    <dl className="admin-application-survey" aria-label="설문 답">
      {answers.map(({ key, title, labels }) => (
        <div key={key}>
          <dt>{title}</dt>
          <dd>{labels.join(', ')}</dd>
        </div>
      ))}
    </dl>
  )
}
