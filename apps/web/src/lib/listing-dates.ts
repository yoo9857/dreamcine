import { OPEN_CALLS, type OpenCall } from '@/src/content/open-calls'
import { BROWSE_ADS, type BrowseAd } from '@/src/content/browse-ads'

const DAY_MS = 86_400_000

/** 오늘의 한국 날짜, YYYY-MM-DD. */
export function koreanDate(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export interface OpenCallToday extends OpenCall {
  /** 마감일까지 남은 날. 0 이면 오늘이 마감이다. */
  readonly daysLeft: number
}

/**
 * 오늘 낼 수 있는 것만, 마감이 가까운 순서로.
 *
 * 해외 마감일도 한국 날짜로 센다. 현지 마감보다 몇 시간 먼저 사라질 뿐, 이미
 * 끝난 것을 열려 있다고 보여주는 일은 없다.
 */
export function openCallsOn(
  today: string,
  calls: readonly OpenCall[] = OPEN_CALLS,
): readonly OpenCallToday[] {
  return calls
    .filter((call) => call.opensOn <= today && today <= call.closesOn)
    .sort((a, b) => a.closesOn.localeCompare(b.closesOn))
    .map((call) => ({
      ...call,
      daysLeft: Math.round(
        (Date.parse(call.closesOn) - Date.parse(today)) / DAY_MS,
      ),
    }))
}

export function daysLeftLabel(daysLeft: number): string {
  return daysLeft === 0 ? '오늘 마감' : `D-${String(daysLeft)}`
}

/** "2027-01-11" → "1월 11일" */
export function monthDayLabel(date: string): string {
  const [, month, day] = date.split('-')
  return `${String(Number(month))}월 ${String(Number(day))}일`
}

export function browseAdOn(
  today: string,
  ads: readonly BrowseAd[] = BROWSE_ADS,
): BrowseAd | undefined {
  return ads.find((ad) => ad.startsOn <= today && today <= ad.endsOn)
}
