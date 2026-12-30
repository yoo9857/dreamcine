// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApplicationDeleteAction } from './ApplicationDeleteAction'

const refresh = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

const fetchMock = vi.fn<typeof fetch>()

function open(hasSurvey: boolean): void {
  render(
    <ApplicationDeleteAction
      id="app_1"
      displayName="하늘필름"
      email="sky@example.test"
      hasSurvey={hasSurvey}
    />,
  )
  fireEvent.click(
    screen.getByRole('button', { name: '하늘필름 지원 정보 삭제' }),
  )
}

const confirmButton = (): HTMLButtonElement =>
  screen.getByRole<HTMLButtonElement>('button', { name: '삭제' })

beforeEach(() => {
  refresh.mockClear()
  fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ApplicationDeleteAction', () => {
  it('누구의 정보인지 보여 주고, 범위를 고르기 전에는 지울 수 없다', () => {
    open(true)
    expect(screen.getByRole('dialog').textContent).toContain(
      '하늘필름 · sky@example.test',
    )
    expect(confirmButton().disabled).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    [/설문 답변만/u, '/api/admin/creator-applications/app_1/survey'],
    [/지원서 전체/u, '/api/admin/creator-applications/app_1'],
  ])('고른 범위만 지우고 목록을 새로 읽는다: %s', async (label, url) => {
    open(true)
    fireEvent.click(screen.getByRole('radio', { name: label }))
    fireEvent.click(confirmButton())

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce()
    })
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledWith(url, { method: 'DELETE' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('설문 답이 없으면 범위를 묻지 않고 지원서 전체를 지운다', async () => {
    open(false)
    expect(screen.queryByRole('radio')).toBeNull()
    fireEvent.click(confirmButton())

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce()
    })
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/creator-applications/app_1',
      { method: 'DELETE' },
    )
  })

  it('취소하면 아무것도 보내지 않고, 다시 열면 고른 범위가 비어 있다', () => {
    open(true)
    fireEvent.click(screen.getByRole('radio', { name: /지원서 전체/u }))
    fireEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: '하늘필름 지원 정보 삭제' }),
    )

    fireEvent.click(
      screen.getByRole('button', { name: '하늘필름 지원 정보 삭제' }),
    )
    expect(confirmButton().disabled).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('실패하면 창을 닫지 않고 이유를 알린다', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: { message: '권한이 없습니다.' } },
        { status: 403 },
      ),
    )
    open(false)
    fireEvent.click(confirmButton())

    expect((await screen.findByRole('alert')).textContent).toBe(
      '권한이 없습니다.',
    )
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('이미 지워진 지원서면 오류 대신 목록을 새로 읽는다', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { message: '없음' } }, { status: 404 }),
    )
    open(false)
    fireEvent.click(confirmButton())

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce()
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
