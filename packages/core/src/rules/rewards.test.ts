import { describe, expect, it } from 'vitest'

import {
  REWARD_POLICY,
  ROULETTE_SLOTS,
  attendanceBoard,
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
})
