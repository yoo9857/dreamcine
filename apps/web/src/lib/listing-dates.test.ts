import { describe, expect, it } from 'vitest'

import { BROWSE_ADS, type BrowseAd } from '@/src/content/browse-ads'
import { OPEN_CALLS, type OpenCall } from '@/src/content/open-calls'

import {
  browseAdOn,
  daysLeftLabel,
  koreanDate,
  monthDayLabel,
  openCallsOn,
} from './listing-dates'

const call = (id: string, opensOn: string, closesOn: string): OpenCall => ({
  id,
  kind: '공모전',
  title: id,
  organizer: '주최',
  opensOn,
  closesOn,
  highlight: '상금',
  detail: '내용',
  href: 'https://example.com/',
})

describe('koreanDate', () => {
  it('한국 자정을 기준으로 날이 바뀐다', () => {
    expect(koreanDate(new Date('2026-12-31T14:59:59Z'))).toBe('2026-12-31')
    expect(koreanDate(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01')
  })
})

describe('openCallsOn', () => {
  const calls = [
    call('나중', '2026-12-01', '2027-03-01'),
    call('오늘 마감', '2026-12-01', '2026-12-31'),
    call('어제 마감', '2026-12-01', '2026-12-30'),
    call('내일 시작', '2027-01-01', '2027-02-01'),
  ]

  it('접수 중인 것만 마감이 가까운 순서로 남긴다', () => {
    expect(
      openCallsOn('2026-12-31', calls).map(({ id, daysLeft }) => [
        id,
        daysLeft,
      ]),
    ).toEqual([
      ['오늘 마감', 0],
      ['나중', 60],
    ])
  })

  it('날이 바뀌면 끝난 것은 빠지고 시작한 것이 들어온다', () => {
    expect(openCallsOn('2027-01-01', calls).map(({ id }) => id)).toEqual([
      '내일 시작',
      '나중',
    ])
  })

  it('남은 날과 마감일을 읽기 쉽게 적는다', () => {
    expect([daysLeftLabel(0), daysLeftLabel(11)]).toEqual(['오늘 마감', 'D-11'])
    expect(monthDayLabel('2027-01-05')).toBe('1월 5일')
  })
})

describe('browseAdOn', () => {
  const ad = (id: string, startsOn: string, endsOn: string): BrowseAd => ({
    id,
    advertiser: '브랜드',
    title: '제목',
    body: '내용',
    cta: '보기',
    href: 'https://example.com/',
    image: '/brand/event.png',
    startsOn,
    endsOn,
  })

  it('기간이 맞는 첫 광고만 건다', () => {
    const ads = [
      ad('지난 광고', '2026-11-01', '2026-11-30'),
      ad('이번 광고', '2026-12-01', '2026-12-31'),
    ]
    expect(browseAdOn('2026-12-31', ads)?.id).toBe('이번 광고')
    expect(browseAdOn('2027-01-01', ads)).toBeUndefined()
  })
})

describe('적어 둔 목록', () => {
  const isDate = (value: string): boolean =>
    /^\d{4}-\d{2}-\d{2}$/u.test(value) && !Number.isNaN(Date.parse(value))

  it('id 가 겹치지 않고, 날짜와 주소가 올바르다', () => {
    const ids = [...OPEN_CALLS, ...BROWSE_ADS].map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const item of OPEN_CALLS) {
      expect(isDate(item.opensOn) && isDate(item.closesOn)).toBe(true)
      expect(item.opensOn <= item.closesOn).toBe(true)
      expect(item.href).toMatch(/^https:\/\//u)
    }
  })
})
