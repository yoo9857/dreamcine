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
          { participation: ['PUBLISH', 'CONTEST'], episodePrice: 'KRW_300' },
          { participation: ['PUBLISH'], episodePrice: 'KRW_500' },
          { episodePrice: 'KRW_300' },
        ])}
      />,
    )

    const panel = screen.getByRole('region', { name: '창작자 설문 집계' })
    expect(
      within(panel).getByText(
        (_, element) =>
          element?.tagName === 'SPAN' &&
          element.textContent ===
            '현재 모집 · 전체 5건 / 설문 응답 3건 / 미응답 2건',
      ),
    ).toBeTruthy()

    const participation = within(panel).getByRole('region', {
      name: '참여 의향 집계',
    })
    expect(
      within(participation).getByRole('heading', { level: 2 }).textContent,
    ).toBe('참여 의향복수 선택 · 응답 2건')
    expect(
      within(participation)
        .getByRole('meter', { name: '참여 의향 · ilog에 작품 공개 선택 비율' })
        .getAttribute('value'),
    ).toBe('100')
    expect(
      within(participation)
        .getByRole('meter', { name: '참여 의향 · 공모전 참가 선택 비율' })
        .getAttribute('value'),
    ).toBe('50')
    expect(
      within(participation).getByText('유료 회차 판매 참여').parentElement
        ?.textContent,
    ).toBe('유료 회차 판매 참여0건 0.0%')

    const price = within(panel).getByRole('region', {
      name: '한 회차의 알맞은 가격 집계',
    })
    expect(within(price).getByText('300원').parentElement?.textContent).toBe(
      '300원2건 66.7%',
    )
    expect(
      within(panel)
        .getByRole('region', { name: '참여할 만한 창작자 수익 몫 집계' })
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
    expect(panel.textContent).toContain('전체 0건 / 설문 응답 0건 / 미응답 0건')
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
          exclusivePeriod: 'MONTHS_1',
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
      ['참여 의향', 'ilog에 작품 공개, 유료 회차 판매 참여'],
      ['받아들일 수 있는 독점 기간', '1개월'],
    ])
  })

  it('설문이 없으면 미응답으로 적는다', () => {
    render(<CreatorSurveyAnswerList survey={null} />)
    expect(screen.getByText('설문: 미응답')).toBeTruthy()
    expect(screen.queryByLabelText('설문 답')).toBeNull()
  })
})
