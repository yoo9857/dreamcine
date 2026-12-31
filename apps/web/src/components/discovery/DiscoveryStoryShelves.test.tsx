// @vitest-environment jsdom
import type { FeedItem } from '@aidream/core'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { DiscoveryStoryShelves } from './DiscoveryStoryShelves'

vi.mock('./DiscoveryBackdrop', () => ({
  DiscoveryBackdrop: ({ episodeId }: { readonly episodeId: string }) => (
    <i data-testid="preview">{episodeId}</i>
  ),
}))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const item: FeedItem = {
  episodeId: 'live',
  title: '공개 작품',
  thumbUrl: '/brand/posters/memory.png',
  durationSec: 120,
  ageRating: 'ALL',
  viewCount: '1200',
  likeCount: 3,
  publishedAt: '2026-08-27T00:00:00.000Z',
  series: { id: 'series', title: '시리즈', slug: 'series', workType: 'SERIES' },
  aspectRatio: 16 / 9,
  creator: {
    handle: 'creator',
    displayName: '작가',
    avatarUrl: null,
    tier: 'BRONZE',
    isVerified: false,
  },
  isLiked: false,
}
const many = [false, true].flatMap((vertical) =>
  Array.from(
    { length: 20 },
    (_, index): FeedItem => ({
      ...item,
      episodeId: `${vertical ? 'tall' : 'wide'}-${String(index)}`,
      title: `${vertical ? '세로' : '가로'} ${String(index)}`,
      viewCount: String(vertical ? 1 : 100 - index),
      aspectRatio: vertical ? 9 / 16 : 16 / 9,
    }),
  ),
)
const hrefs = (): readonly (string | null)[] =>
  screen
    .getAllByRole('link', { name: /모두 보기/u })
    .map((link) => link.getAttribute('href'))

it('opens real collections instead of empty keyword searches', () => {
  render(<DiscoveryStoryShelves items={many} />)
  expect(hrefs()).toEqual([
    '/works?sort=popular',
    '/works?sort=latest',
    '/works?format=long',
    '/works?format=short',
    '/u/higgsfield',
  ])
  expect(
    within(
      screen.getByRole('region', { name: '짧게 발견하는 숏폼' }),
    ).queryByRole('link', { name: /가로/u }),
  ).toBeNull()
})

it('작품이 적으면 같은 작품을 되풀이하지 않고 한 줄만 보여준다', () => {
  render(
    <DiscoveryStoryShelves
      items={[item]}
      latestItems={[item, { ...item, episodeId: 'new', title: '새 작품' }]}
    />,
  )
  expect(hrefs()).toEqual(['/works?sort=popular', '/u/higgsfield'])
  expect(screen.getAllByRole('link', { name: '공개 작품 보기' })).toHaveLength(
    1,
  )
  expect(screen.getByRole('link', { name: '새 작품 보기' })).toBeTruthy()
})

it('keeps festival films out of the rankings', () => {
  render(<DiscoveryStoryShelves items={[item]} />)
  const popular = screen.getByRole('region', {
    name: '지금 가장 많이 보는 이야기',
  })
  expect(
    within(popular).queryByRole('link', { name: 'THREAD 보기' }),
  ).toBeNull()
  expect(
    screen.getByRole('link', { name: 'THREAD 보기' }).getAttribute('href'),
  ).toBe('/watch/higgsfield/thread')
})

it('shows only real festival works when no episodes exist', () => {
  render(<DiscoveryStoryShelves items={[]} />)
  expect(screen.getAllByRole('region')).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'THREAD 보기' })).toBeTruthy()
})

it('ranks by views and keeps works without thumbnails available', () => {
  render(
    <DiscoveryStoryShelves
      items={[
        item,
        {
          ...item,
          episodeId: 'most',
          title: '인기 작품',
          thumbUrl: null,
          viewCount: '9999',
        },
      ]}
    />,
  )
  const [first] = within(
    screen.getByRole('region', { name: '지금 가장 많이 보는 이야기' }),
  ).getAllByRole('link', { name: /작품 보기$/u })
  expect(first?.getAttribute('aria-label')).toBe('인기 작품 보기')
  expect(first?.textContent).toContain('1')
  expect(first?.querySelector('img')).toBeNull()
})

it('마우스가 머물 때만 영상을 부르고, 떠나면 지운다', () => {
  vi.useFakeTimers()
  render(<DiscoveryStoryShelves items={[item]} />)
  const card = screen.getByRole('link', { name: '공개 작품 보기' })
  fireEvent.pointerEnter(card, { pointerType: 'mouse' })
  act(() => {
    vi.advanceTimersByTime(300)
  })
  fireEvent.pointerLeave(card)
  act(() => {
    vi.advanceTimersByTime(1000)
  })
  expect(screen.queryByTestId('preview')).toBeNull()
  fireEvent.pointerEnter(card, { pointerType: 'mouse' })
  act(() => {
    vi.advanceTimersByTime(600)
  })
  expect(screen.getByTestId('preview').textContent).toBe('live')
  fireEvent.pointerLeave(card)
  expect(screen.queryByTestId('preview')).toBeNull()
})
