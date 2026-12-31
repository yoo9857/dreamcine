// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { BrowseHero, type HeroSlide } from './BrowseHero'

vi.mock('./DiscoveryBackdrop', () => ({
  DiscoveryBackdrop: ({ episodeId }: { readonly episodeId: string }) => (
    <i data-testid="film">{episodeId}</i>
  ),
}))
afterEach(cleanup)

const slides = ['첫째', '둘째', '셋째'].map(
  (title): HeroSlide => ({
    episodeId: `ep-${title}`,
    seriesId: `series-${title}`,
    title,
    episodeTitle: null,
    creator: '작가',
    imageUrl: '/brand/works/red-horizon.png',
    durationSec: 312,
    portrait: false,
    likeCount: 0,
    isLiked: false,
    synopsis: null,
  }),
)
const heading = (): string | null =>
  screen.getByRole('heading', { level: 1 }).textContent
const fill = (container: HTMLElement): HTMLElement => {
  const bar = container.querySelector<HTMLElement>('[aria-current="true"] i')
  if (bar === null) throw new Error('진행 줄이 없습니다')
  return bar
}

it('줄이 다 차면 다음 작품으로 넘어가고 한 바퀴 뒤에는 멈춘다', () => {
  const { container } = render(<BrowseHero slides={slides} />)
  const seen = [heading()]
  for (let turn = 0; turn < 3; turn += 1) {
    // jsdom 에는 animation 스타일이 없어 React 가 옛 이름의 이벤트를 듣는다.
    fireEvent(
      fill(container),
      new Event('webkitAnimationEnd', { bubbles: true }),
    )
    seen.push(heading())
  }
  expect(seen).toEqual(['첫째', '둘째', '셋째', '첫째'])
  expect(screen.getByRole('button', { name: '자동 넘김 켜기' })).toBeTruthy()
})

it('고른 작품에 머물고, 재생 주소도 함께 바뀐다', () => {
  render(<BrowseHero slides={slides} />)
  fireEvent.click(screen.getByRole('button', { name: '셋째 소개 보기' }))
  expect(heading()).toBe('셋째')
  expect(
    screen.getByRole('link', { name: '지금 재생' }).getAttribute('href'),
  ).toBe('/watch/ep-셋째')
  expect(screen.getByRole('button', { name: '자동 넘김 켜기' })).toBeTruthy()
})

it('폰에서 옆으로 밀면 넘어가고, 살짝 닿은 것은 무시한다', () => {
  render(<BrowseHero slides={slides} />)
  const hero = screen.getByRole('region', { name: '추천 작품' })
  const swipe = (from: number, to: number): void => {
    fireEvent.touchStart(hero, { touches: [{ clientX: from }] })
    fireEvent.touchEnd(hero, { changedTouches: [{ clientX: to }] })
  }
  swipe(200, 180)
  expect(heading()).toBe('첫째')
  swipe(300, 120)
  expect(heading()).toBe('둘째')
  swipe(120, 300)
  swipe(120, 300)
  expect(heading()).toBe('셋째')
})

it('지금 보이는 작품의 영상만 부른다', () => {
  render(<BrowseHero slides={slides} />)
  expect(screen.getAllByTestId('film').map((node) => node.textContent)).toEqual(
    ['ep-첫째'],
  )
})

it('작품이 하나면 넘기는 버튼을 두지 않는다', () => {
  render(<BrowseHero slides={slides.slice(0, 1)} />)
  expect(screen.queryByRole('button', { name: /자동 넘김/u })).toBeNull()
  expect(screen.queryByRole('button', { name: /소개 보기/u })).toBeNull()
})
