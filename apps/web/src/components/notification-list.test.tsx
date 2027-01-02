// @vitest-environment jsdom

import type { Notification } from '@aidream/core'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NotificationList } from './NotificationList'

afterEach(cleanup)

describe('NotificationList', () => {
  it('renders a type label and marks unread notifications', async () => {
    const item: Notification = {
      id: 'notification_1',
      userId: 'user_1',
      type: 'NEW_FOLLOWER',
      payload: { type: 'NEW_FOLLOWER', actorId: 'actor_1' },
      readAt: null,
      createdAt: new Date('2026-08-25T00:00:00.000Z'),
    }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    render(<NotificationList initialItems={[item]} />)

    expect(screen.getByText('새 팔로워가 생겼습니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '모두 읽음' }))
    await waitFor(() => {
      expect(
        screen
          .getByRole('button', { name: '모두 읽음' })
          .hasAttribute('disabled'),
      ).toBe(true)
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/notifications/read',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('renders the empty state', () => {
    render(<NotificationList initialItems={[]} />)
    expect(screen.getByText('새 알림이 없습니다.')).toBeTruthy()
  })

  it('links a notice to its work and loads older ones without repeats', async () => {
    const item = (id: string): Notification => ({
      id,
      userId: 'user_1',
      type: 'NEW_COMMENT',
      payload: {
        type: 'NEW_COMMENT',
        actorId: 'actor_1',
        episodeId: `episode_${id}`,
        commentId: 'comment_1',
      },
      readAt: new Date('2026-08-25T00:00:00.000Z'),
      createdAt: new Date('2026-08-25T00:00:00.000Z'),
    })
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve(
          JSON.parse(
            JSON.stringify({ items: [item('a'), item('b')], nextCursor: null }),
          ),
        ),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<NotificationList initialItems={[item('a')]} initialCursor="c/1" />)
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      '/watch/episode_a',
    )
    fireEvent.click(screen.getByRole('button', { name: '지난 알림 더 보기' }))
    await waitFor(() => {
      expect(screen.getAllByRole('link')).toHaveLength(2)
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/notifications?limit=20&cursor=c%2F1',
      expect.anything(),
    )
    expect(
      screen.queryByRole('button', { name: '지난 알림 더 보기' }),
    ).toBeNull()
  })
})
