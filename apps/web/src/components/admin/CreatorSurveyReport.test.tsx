// @vitest-environment jsdom

import { summarizeCreatorSurveys } from '@aidream/core'
import { cleanup, render, screen, within } from '@testing-library/react'
import React from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import {
  CreatorSurveyAnswerList,
  CreatorSurveySummaryPanel,
} from './CreatorSurveyReport'

afterEach(() => {
  cleanup()
})

describe('CreatorSurveySummaryPanel', () => {
  it('문항별 응답 수와 선택지별 건수·비율을 한국어 라벨로 보인다', () => {
    render(
      <CreatorSurveySummaryPanel
        total={5}
        summary={summarizeCreatorSurveys([
          { participation: ['PUBLISH', 'CONTEST'], seasonPrice: 'KRW_4900' },
          { participation: ['PUBLISH'], seasonPrice: 'KRW_6900' },
          { seasonPrice: 'KRW_4900' },
        ])}
      />,
    )

    const panel = screen.getByRole('region', { name: '창작자 설문 집계' })
    expect(
      within(panel).getByText(
        (_, element) =>
          element?.tagName === 'SPAN' &&
          element.textContent === '현재 모집 · 미응답 2건',
      ),
    ).toBeTruthy()
    // 위에 전체·응답·응답률 숫자 3개.
    expect(
      Array.from(panel.querySelectorAll('.admin-survey-stats > div')).map(
        (item) => [
          item.querySelector('dt')?.textContent,
          item.querySelector('dd')?.textContent,
        ],
      ),
    ).toEqual([
      ['전체', '5건'],
      ['응답', '3건'],
      ['응답률', '60%'],
    ])

    const participation = within(panel).getByRole('region', {
      name: '참여 의향 집계',
    })
    expect(
      within(participation).getByRole('heading', { level: 2 }).textContent,
    ).toBe('참여 의향복수 선택 · 응답 2건')
    expect(
      within(participation)
        .getByRole('meter', {
          name: '참여 의향 · 드림픽소에 작품 공개 선택 비율',
        })
        .getAttribute('value'),
    ).toBe('100')
    expect(
      within(participation)
        .getByRole('meter', { name: '참여 의향 · 공모전 참가 선택 비율' })
        .getAttribute('value'),
    ).toBe('50')
    // 한 줄 = 선택지 | 막대 | 건수·비율. 선택지는 정의한 순서 그대로이고 0건은 표시해 둔다.
    const rows = Array.from(participation.querySelectorAll('li'))
    expect(rows.map((row) => row.querySelector('span')?.textContent)).toEqual([
      '드림픽소에 작품 공개',
      '공모전 참가',
      '드림픽소 선공개 협의',
      '완결 시즌 유료 판매',
    ])
    expect(rows.map((row) => row.getAttribute('data-zero'))).toEqual([
      'false',
      'false',
      'true',
      'true',
    ])
    expect(
      within(participation).getByText('완결 시즌 유료 판매').parentElement
        ?.textContent,
    ).toBe('완결 시즌 유료 판매0건 0.0%')

    const price = within(panel).getByRole('region', {
      name: '완결 시즌 가격 집계',
    })
    expect(within(price).getByText('4,900원').parentElement?.textContent).toBe(
      '4,900원2건 66.7%',
    )
    expect(
      within(panel)
        .getByRole('region', { name: '창작자 수익 몫 집계' })
        .querySelectorAll('meter'),
    ).toHaveLength(5)
    expect(panel.querySelectorAll('meter')).toHaveLength(25)
  })

  it('응답이 없으면 0건·0.0%로 채운다', () => {
    render(
      <CreatorSurveySummaryPanel
        total={0}
        summary={summarizeCreatorSurveys([])}
      />,
    )
    const panel = screen.getByRole('region', { name: '창작자 설문 집계' })
    expect(panel.textContent).toContain('현재 모집 · 미응답 0건')
    expect(panel.querySelector('.admin-survey-stats')?.textContent).toBe(
      '전체0건응답0건응답률0%',
    )
    expect(panel.querySelectorAll('li[data-zero="true"]')).toHaveLength(25)
    expect(
      Array.from(panel.querySelectorAll('meter')).every(
        (meter) => meter.getAttribute('value') === '0',
      ),
    ).toBe(true)
  })
})

describe('CreatorSurveyAnswerList', () => {
  it('지원서의 설문 답을 문항 이름과 한국어 라벨로 보인다', () => {
    render(
      <CreatorSurveyAnswerList
        survey={{
          participation: ['PUBLISH', 'PAID_EPISODES'],
          earlyAccessPeriod: 'MONTHS_1',
        }}
      />,
    )
    const rows = Array.from(
      screen.getByLabelText('설문 답').querySelectorAll('div'),
    ).map((row) => [
      row.querySelector('dt')?.textContent,
      row.querySelector('dd')?.textContent,
    ])
    expect(rows).toEqual([
      ['참여 의향', '드림픽소에 작품 공개, 완결 시즌 유료 판매'],
      ['선공개 기간', '1개월'],
    ])
  })

  it('설문이 없으면 미응답으로 적는다', () => {
    render(<CreatorSurveyAnswerList survey={null} />)
    expect(screen.getByText('설문: 미응답')).toBeTruthy()
    expect(screen.queryByLabelText('설문 답')).toBeNull()
  })
})
