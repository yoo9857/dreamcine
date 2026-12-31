// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React, { useState, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ReleaseCard } from './ReleaseCard'
import { EMPTY_DETAILS, type DetailsDraft } from './types'
import type { ReleaseFlow } from './use-release-flow'

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(cleanup)

const decide = vi.fn()

function Card(): ReactNode {
  const [draft, setDraft] = useState<DetailsDraft>({
    ...EMPTY_DETAILS,
    title: '夜の龍',
    tools: ['Kling'],
  })
  const flow = {
    draft,
    setDraft: (patch: Partial<DetailsDraft>) => {
      setDraft((current) => ({ ...current, ...patch }))
    },
    frames: [],
    cover: 0,
    poster: null,
    source: undefined,
    portrait: false,
    decide,
  } as unknown as ReleaseFlow
  return (
    <>
      <ReleaseCard
        flow={flow}
        works={[]}
        finished={false}
        onEditTitle={vi.fn()}
        onEditTools={vi.fn()}
      />
      <output>{draft.language}</output>
    </>
  )
}

const row = (): HTMLElement =>
  screen.getByRole('button', { name: /^영상 언어/u })

describe('ReleaseCard 의 영상 언어', () => {
  it('묻지 않고 한국어로 두며, 자막을 만들지 않는다', () => {
    render(<Card />)
    expect(row().textContent).toBe('영상 언어한국어')
    expect(row().getAttribute('aria-expanded')).toBe('false')
  })

  it('외국어를 고르면 줄이 접히고 자막을 만든다고 보여준다', () => {
    render(<Card />)
    fireEvent.click(row())
    expect(screen.getByText(/한국어 자막을 만들고/u)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '일본어' }))
    expect(screen.getByRole('status').textContent).toBe('ja')
    expect(row().textContent).toBe('영상 언어일본어 · 한국어 자막 만들기')
    expect(row().getAttribute('aria-expanded')).toBe('false')
  })

  it('한 번에 한 줄만 펼친다', () => {
    render(<Card />)
    fireEvent.click(row())
    fireEvent.click(screen.getByRole('button', { name: /^관람 등급/u }))
    expect(row().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: '일본어' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '15세' }))
    expect(
      screen.getByRole('button', { name: /^관람 등급/u }).textContent,
    ).toBe('관람 등급15세')
  })
})
