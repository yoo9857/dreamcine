// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import React from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import type { CreatorDirectoryItem } from '@/src/services/user/get-featured-creators'

import { CreatorDirectory } from './CreatorDirectory'

afterEach(cleanup)

beforeAll(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined
      }
      unobserve() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
})

const creators: readonly CreatorDirectoryItem[] = [
  {
    handle: 'first.creator',
    displayName: '첫 작가',
    bio: '도시의 이야기를 만듭니다.',
    avatarUrl: null,
    tier: 'GOLD',
    isVerified: true,
    followerCount: 100,
    seriesCount: 2,
    monthlySeriesCount: 1,
    works: [
      {
        id: 'city',
        title: '도시의 밤',
        watchPath: '/watch/city-episode',
        posterUrl: null,
        durationSec: 30,
      },
    ],
  },
  {
    handle: 'second.creator',
    displayName: '두 번째 작가',
    bio: '자연의 이야기를 만듭니다.',
    avatarUrl: null,
    tier: 'GOLD',
    isVerified: true,
    followerCount: 200,
    seriesCount: 8,
    monthlySeriesCount: 1,
  },
]

describe('CreatorDirectory', () => {
  it('filters creators and keeps profile links navigable', () => {
    render(<CreatorDirectory initialCreators={creators} />)

    fireEvent.change(
      screen.getByPlaceholderText('이름, @아이디 또는 작품 검색'),
      {
        target: { value: 'second.creator' },
      },
    )

    const worlds = within(
      screen.getByRole('region', { name: '검색한 작가와 작품' }),
    )
    expect(worlds.queryByRole('heading', { name: '첫 작가' })).toBeNull()
    expect(worlds.getByRole('heading', { name: '두 번째 작가' })).toBeTruthy()
    expect(
      screen
        .getByRole('link', { name: /두 번째 작가 @second.creator/ })
        .getAttribute('href'),
    ).toBe('/u/second.creator')
  })

  it('sorts creators by work count with a pressed state', () => {
    const { container } = render(
      <CreatorDirectory initialCreators={creators} />,
    )

    fireEvent.change(
      screen.getByPlaceholderText('이름, @아이디 또는 작품 검색'),
      {
        target: { value: '작가' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: '공개 작품순' }))

    const headings = Array.from(
      container.querySelectorAll('.creator-world h3'),
    ).map((node) => node.textContent)
    expect(headings).toEqual(['두 번째 작가', '첫 작가'])
    expect(
      screen
        .getByRole('button', { name: '공개 작품순' })
        .getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('renders monthly creators once and keeps their work worlds visible', () => {
    const { container } = render(
      <CreatorDirectory
        initialCreators={[...creators, ...creators.slice(0, 1)]}
        monthLabel="2026년 10월"
      />,
    )
    const monthly = container.querySelectorAll('.creator-monthly-card h3')
    expect(Array.from(monthly).map((node) => node.textContent)).toEqual([
      '첫 작가',
      '두 번째 작가',
    ])
    expect(container.querySelectorAll('.creator-world')).toHaveLength(2)
    expect(screen.getByText('2명의 작가')).toBeTruthy()
    expect(screen.queryByText('일치하는 작가가 없습니다.')).toBeNull()
    expect(
      screen.getByRole('link', { name: '도시의 밤 재생' }).getAttribute('href'),
    ).toBe('/watch/city-episode')
    expect(container.querySelector('.coverflow-frame')).toBeTruthy()
  })

  it('searches handles with @ and work titles, then clears the search', () => {
    render(<CreatorDirectory initialCreators={creators} />)
    const input = screen.getByRole('textbox', { name: '작가와 작품 검색' })
    fireEvent.change(input, { target: { value: '@first.creator' } })
    const worlds = within(
      screen.getByRole('region', { name: '검색한 작가와 작품' }),
    )
    expect(worlds.getByRole('heading', { name: '첫 작가' })).toBeTruthy()
    expect(worlds.queryByRole('heading', { name: '두 번째 작가' })).toBeNull()
    fireEvent.change(input, { target: { value: '도시의 밤' } })
    expect(screen.getByRole('link', { name: '도시의 밤 재생' })).toBeTruthy()
    fireEvent.change(input, { target: { value: '없는이름' } })
    expect(screen.getByText('검색 결과가 없습니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '전체 작가 보기' }))
    expect(screen.getByText('2명의 작가')).toBeTruthy()
  })

  it('keeps best creators even if they did not upload this month', () => {
    const { container } = render(
      <CreatorDirectory
        initialCreators={creators.map((creator) => ({
          ...creator,
          monthlySeriesCount: 0,
          followerCount: null,
        }))}
      />,
    )
    expect(container.querySelectorAll('.creator-monthly-card')).toHaveLength(2)
    expect(container.querySelectorAll('.creator-world')).toHaveLength(2)
    // 팔로워 수를 숨긴 작가는 그 칸을 아예 두지 않는다.
    expect(screen.queryByText('팔로워')).toBeNull()
  })

  it('opens a long list twelve creators at a time', () => {
    const { container } = render(
      <CreatorDirectory
        initialCreators={Array.from({ length: 15 }).flatMap((_, index) =>
          creators.map((creator) => ({
            ...creator,
            handle: `${creator.handle}-${String(index)}`,
          })),
        )}
      />,
    )
    const rows = () => container.querySelectorAll('.creator-world').length
    expect(rows()).toBe(12)
    fireEvent.click(screen.getByRole('button', { name: '작가 더 보기' }))
    expect(rows()).toBe(24)
    fireEvent.click(screen.getByRole('button', { name: '작가 더 보기' }))
    expect(rows()).toBe(30)
    expect(screen.queryByRole('button', { name: '작가 더 보기' })).toBeNull()
  })

  it('shows exactly five distinct best creators in the selected order', () => {
    const many = Array.from({ length: 7 }, (_, index) => ({
      ...creators[0],
      handle: `creator${String(index)}`,
      displayName: `Creator ${String(index)}`,
      bio: null,
      avatarUrl: null,
      tier: 'BRONZE' as const,
      isVerified: false,
      followerCount: 0,
      seriesCount: 1,
    }))
    const { container } = render(
      <CreatorDirectory
        initialCreators={many}
        featuredHandles={[
          'creator4',
          'creator2',
          'creator2',
          'creator0',
          'creator6',
          'creator1',
          'creator3',
        ]}
      />,
    )
    expect(
      Array.from(container.querySelectorAll('.creator-monthly-card h3')).map(
        (node) => node.textContent,
      ),
    ).toEqual(['Creator 4', 'Creator 2', 'Creator 0', 'Creator 6', 'Creator 1'])
    expect(container.querySelectorAll('.creator-best-pending')).toHaveLength(0)
    expect(container.querySelectorAll('.creator-world')).toHaveLength(7)
  })

  it('fills five slots with real creators after the curated selection', () => {
    const first = creators[0]
    if (first === undefined) throw new Error('Missing creator fixture')
    const many = Array.from({ length: 6 }, (_, index) => ({
      ...first,
      handle: `creator${String(index)}`,
      displayName: `Creator ${String(index)}`,
    }))
    const { container } = render(
      <CreatorDirectory
        initialCreators={many}
        featuredHandles={['missing', 'creator4', 'creator4', 'creator2']}
      />,
    )
    expect(
      Array.from(container.querySelectorAll('.creator-monthly-card h3')).map(
        (node) => node.textContent,
      ),
    ).toEqual(['Creator 4', 'Creator 2', 'Creator 0', 'Creator 1', 'Creator 3'])
    const monthly = within(
      screen.getByRole('region', { name: '이달의 작가 입체 슬라이드' }),
    )
    expect(container.querySelectorAll('.creator-monthly-profile')).toHaveLength(
      5,
    )
    expect(monthly.getAllByRole('link')).toHaveLength(1)
    expect(
      monthly.getByRole('button', { name: '자동 전환 일시정지' }),
    ).toBeTruthy()
  })

  it('switches the active profile with navigation and allows pausing', () => {
    render(<CreatorDirectory initialCreators={creators} />)
    const monthly = within(
      screen.getByRole('region', { name: '이달의 작가 입체 슬라이드' }),
    )
    expect(
      monthly
        .getByRole('link', { name: '두 번째 작가 작가 프로필 보기' })
        .getAttribute('href'),
    ).toBe('/u/second.creator')
    fireEvent.click(monthly.getByRole('button', { name: '다음 작가 보기' }))
    expect(
      monthly
        .getByRole('link', { name: '첫 작가 작가 프로필 보기' })
        .getAttribute('href'),
    ).toBe('/u/first.creator')
    fireEvent.click(monthly.getByRole('button', { name: '자동 전환 일시정지' }))
    expect(
      monthly
        .getByRole('button', { name: '자동 전환 시작' })
        .getAttribute('aria-pressed'),
    ).toBe('false')
  })
})
