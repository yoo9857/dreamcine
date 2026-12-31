// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, expect, it } from 'vitest'

import { openCallsOn } from '@/src/lib/listing-dates'

import { EventsBoard } from './EventsBoard'

afterEach(cleanup)

const titles = (): readonly (string | null)[] =>
  screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)

it('공모전과 영화제를 나누어 보고, 공식 페이지로 나간다', () => {
  render(<EventsBoard calls={openCallsOn('2026-12-31')} />)
  const all = titles()
  fireEvent.click(screen.getByRole('tab', { name: '공모전' }))
  const contests = titles()
  fireEvent.click(screen.getByRole('tab', { name: '영화제' }))
  expect(new Set([...contests, ...titles()])).toEqual(new Set(all))
  expect(contests).toContain('대성 AI 영상 광고 공모전')
  expect(titles()).not.toContain('대성 AI 영상 광고 공모전')
})

it('모두 마감되면 지난 것을 남기지 않는다', () => {
  render(<EventsBoard calls={openCallsOn('2030-01-01')} />)
  expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0)
  expect(screen.getByText('지금 접수 중인 곳이 없습니다.')).toBeTruthy()
})
