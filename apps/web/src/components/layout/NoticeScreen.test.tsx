// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import NotFound from '@/app/not-found'

import { RetryNotice } from './RetryNotice'

const refresh = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

beforeEach(() => {
  vi.stubGlobal('React', React)
})
afterEach(() => {
  cleanup()
  refresh.mockReset()
  vi.unstubAllGlobals()
})

describe('없는 주소와 오류 화면', () => {
  it('없는 주소에서는 홈과 작품 목록으로 갈 수 있다', () => {
    render(<NotFound />)
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: '페이지를 찾을 수 없습니다',
      }),
    ).toBeTruthy()
    expect(
      screen.getByRole('link', { name: '홈으로' }).getAttribute('href'),
    ).toBe('/')
    expect(
      screen.getByRole('link', { name: '작품 둘러보기' }).getAttribute('href'),
    ).toBe('/works')
    expect(screen.getByRole('link', { name: 'Dreamfixo' })).toBeTruthy()
  })

  it('다시 시도하면 서버에 새로 요청한 뒤 오류 경계를 푼다', () => {
    const order: string[] = []
    refresh.mockImplementation(() => order.push('refresh'))
    render(<RetryNotice reset={() => order.push('reset')} />)
    expect(screen.getByRole('alert').textContent).toContain(
      '화면을 불러오지 못했습니다',
    )
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(order).toEqual(['refresh', 'reset'])
    expect(
      screen.getByRole('link', { name: '홈으로' }).getAttribute('href'),
    ).toBe('/')
  })

  it('메뉴가 있는 화면 안에서는 본문 표시(main)를 겹쳐 쓰지 않는다', () => {
    const { rerender } = render(<RetryNotice inShell reset={vi.fn()} />)
    expect(screen.queryByRole('main')).toBeNull()
    rerender(<RetryNotice reset={vi.fn()} />)
    expect(screen.getByRole('main')).toBeTruthy()
  })
})
