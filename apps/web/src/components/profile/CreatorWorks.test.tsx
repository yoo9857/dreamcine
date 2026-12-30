// @vitest-environment jsdom

import type { SeriesResponse, WorkType } from '@aidream/core'
import { cleanup, render, screen, within } from '@testing-library/react'
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CreatorWorks, type CreatorWorkItem } from './CreatorWorks'

vi.mock('@aidream/db', () => ({}))

afterEach(cleanup)

function work(
  id: string,
  workType: WorkType,
  extra: Partial<CreatorWorkItem> = {},
  views = '10',
): CreatorWorkItem {
  return {
    series: {
      id,
      title: `작품 ${id}`,
      workType,
      synopsis: null,
      isCompleted: false,
      totalViews: views,
    } as SeriesResponse,
    posterUrl: null,
    playHref: `/watch/${id}-1`,
    durationSec: 139,
    episodeCount: 1,
    recent: [],
    ...extra,
  }
}

const episode = (seasonNumber: number, number: number) => ({
  seasonNumber,
  number,
  title: `${String(seasonNumber)}-${String(number)}`,
  href: `/watch/e${String(seasonNumber)}${String(number)}`,
  thumbUrl: null,
})

describe('CreatorWorks', () => {
  it('splits works by how they are watched, most viewed kind first', () => {
    render(
      <CreatorWorks
        works={[
          work('film', 'FILM', {}, '5'),
          work('short', 'SHORT_FORM', {}, '900'),
          work('serial', 'SERIES', {}, '40'),
        ]}
      />,
    )
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((item) => item.textContent),
    ).toEqual(['숏폼 1', '시리즈 1', '단편 1'])
  })

  it('plays a single film at once and never calls it an episode', () => {
    render(
      <CreatorWorks works={[work('a', 'FILM'), work('b', 'MUSIC_VIDEO')]} />,
    )
    const link = screen.getByRole('link', { name: /작품 a/ })
    expect(link.getAttribute('href')).toBe('/watch/a-1')
    expect(link.textContent).toContain('2:19')
    expect(screen.queryByText(/1화/)).toBeNull()
  })

  it('opens a series page and lists its recent episodes', () => {
    render(
      <CreatorWorks
        works={[
          work('s', 'SERIES', {
            episodeCount: 6,
            recent: [episode(1, 5), episode(1, 6)],
          }),
        ]}
      />,
    )
    expect(
      screen.getByRole('link', { name: '작품 s' }).getAttribute('href'),
    ).toBe('/series/s')
    expect(screen.getByText('총 6화 · 연재 중 · 조회 10')).toBeTruthy()
    const strip = screen.getByRole('list', { name: '작품 s 최근 회차' })
    expect(
      within(strip)
        .getAllByRole('link')
        .map((item) => item.getAttribute('href')),
    ).toEqual(['/watch/e15', '/watch/e16'])
    expect(strip.textContent).not.toContain('시즌')
    expect(
      screen.getByRole('link', { name: /처음부터 보기/ }).getAttribute('href'),
    ).toBe('/watch/s-1')
  })

  it('names the season only when a series has more than one', () => {
    render(
      <CreatorWorks
        works={[
          work('s', 'SERIES', { recent: [episode(1, 2), episode(2, 1)] }),
        ]}
      />,
    )
    const strip = screen.getByRole('list', { name: '작품 s 최근 회차' })
    expect(strip.textContent).toContain('시즌1 2화')
    expect(strip.textContent).toContain('시즌2 1화')
  })

  it('keeps the address and credit a partner work brings', () => {
    render(
      <CreatorWorks
        works={[
          work('p', 'FILM', {
            playHref: null,
            override: { href: '/films/p', meta: '감독 · 5:44' },
          }),
        ]}
      />,
    )
    expect(
      screen.getByRole('link', { name: '작품 p' }).getAttribute('href'),
    ).toBe('/films/p')
    expect(screen.getByText('감독 · 5:44')).toBeTruthy()
    expect(screen.queryByText('재생하기')).toBeNull()
  })

  it('still opens the work page when no episode can be played', () => {
    render(
      <CreatorWorks
        works={[
          work('a', 'FILM', { playHref: null }),
          work('b', 'FILM', { playHref: null }),
        ]}
      />,
    )
    expect(
      screen.getByRole('link', { name: /작품 a/ }).getAttribute('href'),
    ).toBe('/series/a')
  })
})
