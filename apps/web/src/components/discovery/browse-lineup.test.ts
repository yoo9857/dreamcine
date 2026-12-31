import type { FeedItem } from '@aidream/core'
import { describe, expect, it } from 'vitest'

import { browseShelves, clock, heroStories, runningTime } from './browse-lineup'

function work(
  id: string,
  views: number,
  options: { readonly vertical?: boolean; readonly series?: string } = {},
): FeedItem {
  return {
    episodeId: id,
    title: id,
    thumbUrl: `https://cdn.example.com/${id}.jpg`,
    durationSec: 60,
    ageRating: 'ALL',
    viewCount: String(views),
    likeCount: 0,
    publishedAt: '2026-12-01T00:00:00.000Z',
    series: {
      id: options.series ?? `series-${id}`,
      title: options.series ?? id,
      slug: id,
      workType: 'SERIES',
    },
    aspectRatio: options.vertical === true ? 9 / 16 : 16 / 9,
    creator: {
      handle: 'maker',
      displayName: '작가',
      avatarUrl: null,
      tier: 'BRONZE',
      isVerified: false,
    },
    isLiked: false,
  }
}
const works = (
  count: number,
  prefix: string,
  vertical = false,
): readonly FeedItem[] =>
  Array.from({ length: count }, (_, index) =>
    work(`${prefix}${String(index)}`, 1000 - index, { vertical }),
  )

describe('heroStories', () => {
  it('한 작품은 한 번만, 그림이 있는 작품만 다섯까지 소개한다', () => {
    const stories = heroStories([
      work('왕국 1화', 9, { series: '왕국' }),
      work('왕국 2화', 8, { series: '왕국' }),
      { ...work('그림 없음', 7), thumbUrl: null },
      ...works(6, 'w'),
    ])
    expect(stories.map(({ title }) => title)).toEqual([
      '왕국',
      'w0',
      'w1',
      'w2',
      'w3',
    ])
    expect(stories[0]?.episodeTitle).toBe('왕국 1화')
    expect(stories[1]?.episodeTitle).toBeNull()
  })

  it('그림이 하나도 없으면 첫 작품이라도 소개한다', () => {
    const bare = [
      { ...work('a', 1), thumbUrl: null },
      { ...work('b', 1), thumbUrl: null },
    ]
    expect(heroStories(bare).map(({ title }) => title)).toEqual(['a'])
    expect(heroStories([])).toEqual([])
  })
})

describe('browseShelves', () => {
  it('작품이 적으면 조회수 순서로 한 줄에 모은다', () => {
    const shelves = browseShelves(
      [work('적음', 3), work('많음', 90)],
      [work('새것', 0), work('적음', 3)],
    )
    expect(shelves.ranked.map(({ id }) => id)).toEqual(['많음', '적음', '새것'])
    expect([shelves.latest, shelves.long, shelves.short]).toEqual([[], [], []])
  })

  it('작품이 많으면 나누어 놓되 한 작품을 두 번 놓지 않는다', () => {
    const wide = works(22, 'w')
    const tall = works(10, 't', true).map((item) => ({
      ...item,
      viewCount: '1',
    }))
    const shelves = browseShelves(wide, [...wide, ...tall])
    const ids = [
      ...shelves.ranked,
      ...shelves.latest,
      ...shelves.long,
      ...shelves.short,
    ].map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(shelves.ranked).toHaveLength(8)
    expect(shelves.latest).toHaveLength(8)
    expect(shelves.long).toHaveLength(5)
    expect(shelves.short).toHaveLength(10)
    expect(shelves.short.every(({ vertical }) => vertical)).toBe(true)
  })

  it('몇 장만 남는 선반은 만들지 않고 새 작품 줄에 잇는다', () => {
    const wide = works(18, 'w')
    const tall = works(3, 't', true).map((item) => ({
      ...item,
      viewCount: '1',
    }))
    const shelves = browseShelves(wide, [...wide, ...tall])
    expect(shelves.long).toEqual([])
    expect(shelves.short).toEqual([])
    expect(shelves.latest).toHaveLength(13)
  })

  it('조회수는 열 번부터, 짧게 줄여 적는다', () => {
    const { ranked } = browseShelves(
      [work('a', 12840), work('b', 10), work('c', 9)],
      [],
    )
    expect(ranked.map(({ views }) => views)).toEqual(['1.3만', '10', null])
  })

  it('나이 확인이 필요한 작품은 미리 보여주지 않는다', () => {
    const [card] = browseShelves(
      [{ ...work('a', 1), ageRating: 'A19' }],
      [],
    ).ranked
    expect(card?.previewId).toBeNull()
  })
})

it('길이를 읽기 쉽게 적는다', () => {
  expect([clock(47), clock(312), clock(3725)]).toEqual([
    '0:47',
    '5:12',
    '1:02:05',
  ])
  expect([runningTime(47), runningTime(312), runningTime(7200)]).toEqual([
    '47초',
    '5분 12초',
    '2시간',
  ])
  expect([runningTime(180), runningTime(3725)]).toEqual(['3분', '1시간 2분'])
})
