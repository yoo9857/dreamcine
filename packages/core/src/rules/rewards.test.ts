import { describe, expect, it } from 'vitest'

import {
  MISSIONS,
  REWARD_POLICY,
  ROULETTE_SLOTS,
  WATCH_REPORT_MAX_SEC,
  attendanceBoard,
  boosted,
  creditWatch,
  newMemberBoost,
  nextAttendance,
  previewSeconds,
  rewardDay,
  rouletteSlotFor,
  vipBadge,
} from './rewards.js'

describe('rewards', () => {
  it('광고 두 번이면 회차 하나다', () => {
    expect(REWARD_POLICY.AD_POINTS * 2).toBe(REWARD_POLICY.EPISODE_COST)
  })

  it('하루는 한국 시간 0시에 바뀐다', () => {
    expect(rewardDay(new Date('2026-12-31T14:59:59.000Z'))).toBe('2026-12-31')
    expect(rewardDay(new Date('2026-12-31T15:00:00.000Z'))).toBe('2027-01-01')
  })

  it('이어서 출석하면 다음 칸을, 빠지면 첫 칸을 준다', () => {
    const yesterday = { streakDay: 2, lastDay: '2026-12-30' }
    expect(nextAttendance(yesterday, '2026-12-31')).toEqual({
      streakDay: 3,
      points: 20,
    })
    expect(nextAttendance(yesterday, '2027-01-01')).toEqual({
      streakDay: 1,
      points: 10,
    })
    expect(
      nextAttendance({ streakDay: 0, lastDay: null }, '2026-12-31'),
    ).toEqual({
      streakDay: 1,
      points: 10,
    })
  })

  it('같은 날 두 번은 없고, 7일을 채우면 새 판이다', () => {
    const full = { streakDay: 7, lastDay: '2026-12-31' }
    expect(nextAttendance(full, '2026-12-31')).toBeNull()
    expect(attendanceBoard(full, '2026-12-31')).toEqual({
      streakDay: 7,
      claimedToday: true,
    })
    expect(nextAttendance(full, '2027-01-01')?.streakDay).toBe(1)
  })

  it('룰렛은 공개한 확률 그대로 나뉜다', () => {
    const counts = ROULETTE_SLOTS.map(() => 0)
    for (let roll = 0; roll < 100; roll += 1) {
      const slot = rouletteSlotFor(roll)
      counts[slot] = (counts[slot] ?? 0) + 1
    }
    expect(counts).toEqual(ROULETTE_SLOTS.map((slot) => slot.percent))
    expect(() => rouletteSlotFor(100)).toThrow(RangeError)
  })

  it('VIP 표시는 구독 중일 때만 붙는다', () => {
    const now = new Date('2026-12-31T00:00:00.000Z')
    expect(vipBadge(new Date('2027-01-01T00:00:00.000Z'), now)).toEqual({
      isVip: true,
    })
    expect(vipBadge('2027-01-01T00:00:00.000Z', now)).toEqual({ isVip: true })
    expect(vipBadge(now, now)).toEqual({})
    expect(vipBadge(null, now)).toEqual({})
    expect(vipBadge(undefined, now)).toEqual({})
  })

  it('미리보기는 짧은 영상의 결말을 보여 주지 않는다', () => {
    expect(previewSeconds(30)).toBe(9)
    expect(previewSeconds(15)).toBe(5)
    expect(previewSeconds(3600)).toBe(60)
  })

  it('가입하고 14일 동안만 두 배를 준다', () => {
    const joined = new Date('2027-01-01T03:00:00.000Z')
    const last = new Date('2027-01-15T02:59:59.000Z')
    const over = new Date('2027-01-15T03:00:00.000Z')
    expect(newMemberBoost(joined, last)).toEqual(over)
    expect(boosted(10, joined, last)).toBe(20)
    expect(newMemberBoost(joined, over)).toBeNull()
    expect(boosted(10, joined, over)).toBe(10)
  })

  it('실제로 흐른 시간보다 많이 봤다는 말은 받지 않는다', () => {
    let now = new Date('2027-01-01T03:00:00.000Z')
    let countedUntil: Date | null = null
    let total = 0
    const report = (seconds: number, passed: number) => {
      now = new Date(now.getTime() + passed * 1000)
      const result = creditWatch(countedUntil, seconds, now)
      countedUntil = result.countedUntil
      total += result.granted
    }
    report(60, 0)
    expect(total).toBe(60)
    // 1초마다 60초씩 봤다고 100번 말해도, 첫 여유와 흐른 100초까지만 준다.
    for (let index = 0; index < 100; index += 1) report(60, 1)
    expect(total).toBe(WATCH_REPORT_MAX_SEC + 100)
    // 정직하게 1분마다 말하면 그대로 다 받는다.
    for (let index = 0; index < 10; index += 1) report(60, 60)
    expect(total).toBe(WATCH_REPORT_MAX_SEC + 100 + 600)
    // 오래 쉬었다 와도 한 번에 받을 수 있는 몫은 정해져 있다.
    report(WATCH_REPORT_MAX_SEC, 86_400)
    expect(total).toBe(WATCH_REPORT_MAX_SEC * 2 + 700)
  })

  it('거꾸로 간 시계나 음수로는 아무것도 바뀌지 않는다', () => {
    const now = new Date('2027-01-01T03:00:00.000Z')
    const later = new Date(now.getTime() + 60_000)
    expect(creditWatch(later, 60, now).granted).toBe(0)
    expect(creditWatch(now, -5, later).granted).toBe(0)
  })

  it('알림 보너스만 한 번뿐이고 곱하지 않는다', () => {
    const once = Object.entries(MISSIONS).filter(([, rule]) => !rule.isDaily)
    expect(once.map(([kind]) => kind)).toEqual(['NOTIFICATIONS_ON'])
    expect(MISSIONS.NOTIFICATIONS_ON.isBoosted).toBe(false)
  })
})
