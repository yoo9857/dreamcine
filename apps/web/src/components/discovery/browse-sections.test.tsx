// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import React from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import type { BrowseAd } from '@/src/content/browse-ads'
import { CONTACT_EMAIL } from '@/src/content/contact'
import type { OpenCallToday } from '@/src/lib/listing-dates'

import { DiscoveryAd } from './DiscoveryAd'
import { DiscoveryOpenCalls } from './DiscoveryOpenCalls'
import { DiscoveryStoryShelves } from './DiscoveryStoryShelves'

afterEach(cleanup)

const calls = Array.from(
  { length: 7 },
  (_, index): OpenCallToday => ({
    id: `call-${String(index)}`,
    kind: '영화제',
    title: `영화제 ${String(index)}`,
    organizer: '주최',
    opensOn: '2026-12-01',
    closesOn: '2027-01-11',
    highlight: '참가비 없음',
    detail: '내용',
    href: `https://example.com/${String(index)}`,
    daysLeft: 11,
  }),
)

describe('DiscoveryOpenCalls', () => {
  it('마감이 가까운 다섯 곳만 보여주고 나머지는 모두 보기로 보낸다', () => {
    render(<DiscoveryOpenCalls calls={calls} />)
    const rows = within(screen.getByRole('list')).getAllByRole('link')
    expect(rows).toHaveLength(5)
    expect(rows[0]?.getAttribute('href')).toBe('https://example.com/0')
    expect(rows[0]?.getAttribute('rel')).toBe('noopener noreferrer')
    expect(rows[0]?.textContent).toContain('D-11')
    expect(
      screen
        .getByRole('link', { name: '공모전·영화제 모두 보기' })
        .getAttribute('href'),
    ).toBe('/events')
  })

  it('접수 중인 곳이 없어도 ilog 모집은 남는다', () => {
    render(<DiscoveryOpenCalls calls={[]} />)
    expect(screen.queryByRole('list')).toBeNull()
    expect(
      screen
        .getByRole('link', { name: /크리에이터 모집/u })
        .getAttribute('href'),
    ).toBe('/creator-apply')
  })
})

describe('DiscoveryAd', () => {
  it('걸린 광고는 광고라고 밝히고 광고 링크로 표시한다', () => {
    const ad: BrowseAd = {
      id: 'ad',
      advertiser: '브랜드',
      title: '새 카메라',
      body: '내용',
      cta: '보러 가기',
      href: 'https://example.com/ad',
      image: '/brand/event.png',
      startsOn: '2026-12-01',
      endsOn: '2026-12-31',
    }
    render(<DiscoveryAd ad={ad} />)
    const slot = screen.getByRole('complementary', { name: '광고' })
    expect(within(slot).getByText('광고 · 브랜드')).toBeTruthy()
    expect(within(slot).getByRole('link').getAttribute('rel')).toContain(
      'sponsored',
    )
  })

  it('걸린 광고가 없으면 광고 문의를 받는다', () => {
    render(<DiscoveryAd ad={undefined} />)
    expect(screen.getByRole('link').getAttribute('href')).toMatch(
      new RegExp(`^mailto:${CONTACT_EMAIL}`, 'u'),
    )
  })
})

it('선반이 비어 있어도 끼운 자리는 순서대로 나온다', () => {
  render(
    <DiscoveryStoryShelves
      items={[]}
      after={{ trending: <p>공모전 자리</p>, latest: <p>광고 자리</p> }}
    />,
  )
  const contest = screen.getByText('공모전 자리')
  const order = contest.compareDocumentPosition(screen.getByText('광고 자리'))
  expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
