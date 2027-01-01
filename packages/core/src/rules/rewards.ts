import type { MissionKind } from '../enums.js'

/**
 * 포인트와 VIP 의 규칙. (T21_REWARDS_VIP.md, T22_GOOGLE_PLAY.md)
 *
 * 활동 **점수**(등급, member-tier.ts)와 다른 값이다. 점수는 쌓이기만 하고,
 * 포인트는 회차를 여는 데 쓴다.
 */
export const REWARD_POLICY = {
  /** 계정마다 처음 이만큼은 포인트 없이 연다. */
  FREE_EPISODES: 10,
  EPISODE_COST: 100,
  /** 광고 2회 = 회차 1편. */
  AD_POINTS: 50,
  AD_DAILY_MAX: 10,
  /** 연속 출석 n 일째에 받는 포인트. 다 채우면 첫날로 돌아간다. */
  ATTENDANCE_POINTS: [10, 10, 20, 20, 30, 30, 100],
  /** 가입하고 이 기간에는 출석과 시청 보너스를 곱해 준다. */
  NEW_MEMBER_DAYS: 14,
  NEW_MEMBER_MULTIPLIER: 2,
  /** VIP 가 아니면 짧은 변이 이 값을 넘는 화질을 고를 수 없다. */
  FREE_MAX_QUALITY: 720,
} as const

export interface RouletteSlot {
  readonly points: number
  /** 백분율 정수. 모두 더하면 100 이다. 화면에 그대로 공개한다. */
  readonly percent: number
}

export const ROULETTE_SLOTS: readonly RouletteSlot[] = [
  { points: 10, percent: 40 },
  { points: 50, percent: 10 },
  { points: 20, percent: 30 },
  { points: 100, percent: 4 },
  { points: 30, percent: 15 },
  { points: 300, percent: 1 },
]

/** App Store Connect 에 만들 상품. 값은 스토어가 정본이고 앱은 스토어가 준 가격만 보여 준다. */
export const VIP_PRODUCTS = {
  monthly: 'kr.signpost.ilog.vip.monthly',
  yearly: 'kr.signpost.ilog.vip.yearly',
} as const

/** Play Console 에 만들 구독. 상품은 하나이고 기간은 기본 요금제로 나눈다. */
export const PLAY_VIP = {
  productId: 'kr.signpost.ilog.vip',
  basePlans: ['monthly', 'yearly'],
} as const

export interface MissionRule {
  readonly points: number
  /** 채워야 하는 양. 시청은 분, 켜는 것은 1. */
  readonly goal: number
  /** 신규 보너스 기간에 곱해 주는가. */
  readonly isBoosted: boolean
  /** 거짓이면 계정마다 한 번뿐이다. */
  readonly isDaily: boolean
}

export const MISSIONS: Readonly<Record<MissionKind, MissionRule>> = {
  WATCH_30_MIN: { points: 30, goal: 30, isBoosted: true, isDaily: true },
  HOME_DRAMA_5_MIN: { points: 10, goal: 5, isBoosted: true, isDaily: true },
  NOTIFICATIONS_ON: { points: 50, goal: 1, isBoosted: false, isDaily: false },
}

/** 신규 보너스가 끝나는 때. 이미 끝났으면 `null`. */
export function newMemberBoost(joinedAt: Date, now: Date): Date | null {
  const endsAt = new Date(
    joinedAt.getTime() + REWARD_POLICY.NEW_MEMBER_DAYS * DAY_MS,
  )
  return endsAt > now ? endsAt : null
}

/** 지금 받으면 얼마인가. */
export function boosted(points: number, joinedAt: Date, now: Date): number {
  return newMemberBoost(joinedAt, now) === null
    ? points
    : points * REWARD_POLICY.NEW_MEMBER_MULTIPLIER
}

/** 앱이 한 번에 알릴 수 있는 시청 시간. */
export const WATCH_REPORT_MAX_SEC = 90

/**
 * 앱이 알린 시청 시간 가운데 믿을 만큼만 준다. 실제로 흐른 시간보다 많이 봤다는
 * 말은 받지 않으므로, 요청을 여러 번 보내거나 기기를 여럿 써도 더 쌓이지 않는다.
 * `countedUntil` 은 어디까지 셈했는지이고, 처음이면 `null` 이다.
 */
export function creditWatch(
  countedUntil: Date | null,
  seconds: number,
  now: Date,
): { readonly granted: number; readonly countedUntil: Date } {
  const passed =
    countedUntil === null
      ? WATCH_REPORT_MAX_SEC
      : (now.getTime() - countedUntil.getTime()) / 1000
  const room = Math.floor(Math.max(0, Math.min(WATCH_REPORT_MAX_SEC, passed)))
  const granted = Math.min(Math.max(0, Math.floor(seconds)), room)
  return {
    granted,
    countedUntil: new Date(now.getTime() - (room - granted) * 1000),
  }
}

/** 구독이 살아 있는가. 피드 캐시처럼 날짜를 문자열로 담아 둔 곳도 있다. */
export function isVipAt(
  vipUntil: Date | string | null | undefined,
  now: Date,
): boolean {
  if (vipUntil === null || vipUntil === undefined) return false
  return new Date(vipUntil).getTime() > now.getTime()
}

/** 공개 사용자 요약에 얹는 VIP 표시. 구독 중이 아니면 필드 자체를 넣지 않는다. */
export function vipBadge(
  vipUntil: Date | string | null | undefined,
  now: Date = new Date(),
): { readonly isVip?: true } {
  return isVipAt(vipUntil, now) ? { isVip: true } : {}
}

const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** 보상의 하루는 한국 시간 0시에 바뀐다. YYYY-MM-DD */
export function rewardDay(now: Date): string {
  return new Date(now.getTime() + KOREA_OFFSET_MS).toISOString().slice(0, 10)
}

function previousDay(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00.000Z`) - DAY_MS)
    .toISOString()
    .slice(0, 10)
}

export interface AttendanceRecord {
  /** 이번 판에서 채운 날 수. 1~7, 한 번도 안 했으면 0. */
  readonly streakDay: number
  readonly lastDay: string | null
}

/** 오늘 기준으로 화면에 보일 출석판. 하루라도 빠졌거나 판을 다 채웠으면 처음부터다. */
export function attendanceBoard(
  record: AttendanceRecord,
  today: string,
): { readonly streakDay: number; readonly claimedToday: boolean } {
  if (record.lastDay === today)
    return { streakDay: record.streakDay, claimedToday: true }
  const continues =
    record.lastDay === previousDay(today) &&
    record.streakDay < REWARD_POLICY.ATTENDANCE_POINTS.length
  return { streakDay: continues ? record.streakDay : 0, claimedToday: false }
}

/** 오늘 출석하면 받을 것. 이미 했으면 `null`. */
export function nextAttendance(
  record: AttendanceRecord,
  today: string,
): { readonly streakDay: number; readonly points: number } | null {
  const board = attendanceBoard(record, today)
  if (board.claimedToday) return null
  const points = REWARD_POLICY.ATTENDANCE_POINTS[board.streakDay]
  if (points === undefined) return null
  return { streakDay: board.streakDay + 1, points }
}

/** 0 이상 100 미만의 정수 하나로 칸을 고른다. 난수는 부르는 쪽이 준다. */
export function rouletteSlotFor(roll: number): number {
  let edge = 0
  for (const [index, slot] of ROULETTE_SLOTS.entries()) {
    edge += slot.percent
    if (roll < edge) return index
  }
  throw new RangeError(`roulette roll out of range: ${String(roll)}`)
}

/** 열지 않은 회차에서 보여 주는 앞부분. 짧은 영상도 결말까지는 보이지 않게 한다. */
export function previewSeconds(durationSec: number): number {
  return Math.min(60, Math.max(5, Math.floor(durationSec * 0.3)))
}
