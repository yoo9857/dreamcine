// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { ReportDialog } from './ReportDialog'

// 처음 받을 때는 부품을 변환하느라 1초를 넘기기도 한다.
beforeAll(async () => {
  await import('./ReportForm')
})

afterEach(() => {
  cleanup()
  vi.doUnmock('./ReportForm')
  vi.resetModules()
})

describe('ReportDialog', () => {
  it('키보드로 열 수 있고 신고 사유와 상세 입력을 제공한다', async () => {
    render(
      <ReportDialog target="EPISODE" targetId="episode_1" trigger="신고" />,
    )
    fireEvent.click(screen.getByRole('button', { name: '신고' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.getByText('콘텐츠 신고')).toBeTruthy()
    expect(screen.getByLabelText('신고 사유')).toBeTruthy()
    expect(screen.getByLabelText('상세 설명')).toBeTruthy()
  })

  it('신고 창을 받지 못하면 말없이 멈추지 않고 알린다', async () => {
    vi.doMock('./ReportForm', () => {
      throw new Error('offline')
    })
    render(
      <ReportDialog target="EPISODE" targetId="episode_1" trigger="신고" />,
    )
    fireEvent.click(screen.getByRole('button', { name: '신고' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      '신고 창을 열지 못했습니다',
    )
  })
})
