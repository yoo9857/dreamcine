import { randomUUID } from 'node:crypto'

import { REWARD_POLICY, VIP_PRODUCTS } from '@aidream/core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { MembershipState } from '../src/index.js'
import {
  startPostgresTestContext,
  stopPostgresTestContext,
  type PostgresTestContext,
} from './postgres-test-context.js'

const DAY = '2026-12-31'
const NOW = new Date('2026-12-31T03:00:00.000Z')
const DAY_MS = 24 * 60 * 60 * 1000

let context: PostgresTestContext
let seriesId: string

beforeAll(async () => {
  context = await startPostgresTestContext('aidream_rewards_test')
  const owner = await newUser()
  const series = await context.database.series.create({
    data: { ownerId: owner, slug: randomUUID(), title: '보상 시험' },
  })
  seriesId = series.id
}, 180_000)

afterAll(async () => {
  await stopPostgresTestContext(context)
})

/** 신규 보너스가 이미 끝난 회원. */
const LONG_AGO = new Date('2026-01-01T00:00:00.000Z')

async function newUser(createdAt = LONG_AGO): Promise<string> {
  const handle = randomUUID().replaceAll('-', '')
  const user = await context.database.user.create({
    data: {
      handle,
      email: `${handle}@example.test`,
      displayName: handle,
      createdAt,
    },
  })
  return user.id
}

let episodeNumber = 0
async function newEpisode(): Promise<string> {
  episodeNumber += 1
  const episode = await context.database.episode.create({
    data: { seriesId, number: episodeNumber, title: '회차' },
  })
  return episode.id
}

function times<T>(count: number, run: (index: number) => Promise<T>) {
  return Promise.all(Array.from({ length: count }, (_, index) => run(index)))
}

/** 잔액은 언제나 장부의 합과 같아야 한다. */
async function balanceOf(userId: string): Promise<number> {
  const [wallet, ledger] = await Promise.all([
    context.database.pointWallet.findUniqueOrThrow({ where: { userId } }),
    context.database.pointEntry.aggregate({
      where: { userId },
      _sum: { amount: true },
    }),
  ])
  expect(wallet.balance).toBe(ledger._sum.amount ?? 0)
  return wallet.balance
}

async function givePoints(userId: string, amount: number): Promise<void> {
  await context.repo.recordRouletteSpin(
    userId,
    `t${randomUUID()}`.slice(0, 10),
    amount,
  )
}

async function useFreeEpisodes(userId: string): Promise<void> {
  for (let index = 0; index < REWARD_POLICY.FREE_EPISODES; index += 1) {
    await expect(
      context.repo.unlockEpisodeForUser(userId, await newEpisode(), DAY),
    ).resolves.toEqual({ isOpen: true, spent: 'FREE' })
  }
}

describe('points under concurrent requests', () => {
  it('pays attendance once however many times it is pressed', async () => {
    const userId = await newUser()
    const points = await times(20, () =>
      context.repo.claimAttendance(userId, DAY, NOW),
    )
    expect(points.filter((value) => value > 0)).toEqual([10])
    expect(await balanceOf(userId)).toBe(10)
    await expect(
      context.repo.readRewardState(userId, DAY, NOW),
    ).resolves.toMatchObject({
      balance: 10,
      attendance: { streakDay: 1, lastDay: DAY },
    })
    await expect(
      context.repo.claimAttendance(userId, '2027-01-01', NOW),
    ).resolves.toBe(10)
    await expect(
      context.repo.claimAttendance(userId, '2027-01-02', NOW),
    ).resolves.toBe(20)
  })

  it('records one spin a day', async () => {
    const userId = await newUser()
    const spins = await times(20, (index) =>
      context.repo.recordRouletteSpin(userId, DAY, index + 1),
    )
    expect(spins.filter(Boolean)).toHaveLength(1)
    await balanceOf(userId)
    const state = await context.repo.readRewardState(userId, DAY, NOW)
    expect(state.spunToday).toBe(true)
  })

  it('pays one ad once, and stops at the daily maximum', async () => {
    const userId = await newUser()
    const replays = await times(10, () =>
      context.repo.grantAdReward(userId, DAY, 'same'),
    )
    expect(replays.filter((result) => result === 'GRANTED')).toHaveLength(1)
    expect(replays.filter((result) => result === 'DUPLICATE')).toHaveLength(9)

    const more = await times(15, (index) =>
      context.repo.grantAdReward(userId, DAY, `ad-${String(index)}`),
    )
    const max = REWARD_POLICY.AD_DAILY_MAX
    expect(more.filter((result) => result === 'GRANTED')).toHaveLength(max - 1)
    expect(more).toContain('DAILY_MAX')
    expect(await balanceOf(userId)).toBe(max * REWARD_POLICY.AD_POINTS)
    await expect(
      context.repo.grantAdReward(userId, '2027-01-01', 'tomorrow'),
    ).resolves.toBe('GRANTED')
    await expect(context.repo.grantAdReward('nobody', DAY, 'x')).resolves.toBe(
      'UNKNOWN_USER',
    )
  })
})

describe('opening episodes', () => {
  it('uses one free episode however many times it is pressed', async () => {
    const userId = await newUser()
    const episodeId = await newEpisode()
    const results = await times(10, () =>
      context.repo.unlockEpisodeForUser(userId, episodeId, DAY),
    )
    expect(results.every((result) => result.isOpen)).toBe(true)
    expect(results.filter((result) => result.spent === 'FREE')).toHaveLength(1)
    await expect(
      context.repo.readRewardState(userId, DAY, NOW),
    ).resolves.toMatchObject({ freeUsed: 1 })
    await expect(
      context.repo.findEpisodeAccess(userId, episodeId),
    ).resolves.toEqual({ isUnlocked: true, vipUntil: null })
  })

  it('never opens two episodes with the points for one', async () => {
    const userId = await newUser()
    await useFreeEpisodes(userId)
    await expect(
      context.repo.unlockEpisodeForUser(userId, await newEpisode(), DAY),
    ).resolves.toEqual({ isOpen: false, spent: 'NONE' })

    await givePoints(userId, REWARD_POLICY.EPISODE_COST)
    const episodes = await times(5, newEpisode)
    const results = await Promise.all(
      episodes.map((id) => context.repo.unlockEpisodeForUser(userId, id, DAY)),
    )
    expect(results.filter((result) => result.spent === 'POINTS')).toHaveLength(
      1,
    )
    expect(results.filter((result) => result.isOpen)).toHaveLength(1)
    expect(await balanceOf(userId)).toBe(0)
  })

  it('has a database guard against a negative balance', async () => {
    const userId = await newUser()
    await givePoints(userId, 10)
    await expect(
      context.database.pointWallet.update({
        where: { userId },
        data: { balance: -1 },
      }),
    ).rejects.toThrow()
  })
})

describe('membership', () => {
  function state(change: Partial<MembershipState> = {}): MembershipState {
    return {
      store: 'APP_STORE',
      originalTransactionId: randomUUID(),
      productId: VIP_PRODUCTS.monthly,
      environment: 'SANDBOX',
      purchasedAt: NOW,
      expiresAt: new Date(NOW.getTime() + 30 * DAY_MS),
      revokedAt: null,
      signedAt: NOW,
      ...change,
    }
  }
  const vipUntil = async (userId: string): Promise<Date | null> =>
    (await context.repo.findUserById(userId))?.vipUntil ?? null
  const after = (date: Date, days: number): Date =>
    new Date(date.getTime() + days * DAY_MS)

  it('ties a subscription to the first member who registers it', async () => {
    const [first, second] = [await newUser(), await newUser()]
    const bought = state()
    const results = await times(5, () =>
      context.repo.registerMembership(first, bought),
    )
    expect(new Set(results)).toEqual(new Set(['APPLIED']))
    await expect(context.repo.registerMembership(second, bought)).resolves.toBe(
      'OTHER_OWNER',
    )
    expect(await vipUntil(first)).toEqual(bought.expiresAt)
    expect(await vipUntil(second)).toBeNull()
    await expect(
      context.repo.readRewardState(first, DAY, NOW),
    ).resolves.toMatchObject({
      vip: { expiresAt: bought.expiresAt, willRenew: true, store: 'APP_STORE' },
    })
  })

  it('renews, ignores what arrives late, and turns off on refund', async () => {
    const userId = await newUser()
    const first = state()
    await context.repo.registerMembership(userId, first)
    const renewed = {
      ...first,
      purchasedAt: first.expiresAt,
      expiresAt: after(first.expiresAt, 30),
      signedAt: first.expiresAt,
      willRenew: false,
    }
    await expect(context.repo.updateMembership(renewed)).resolves.toBe(
      'APPLIED',
    )
    // 지난 기간의 환불과 옛 알림은 지금의 구독을 건드리지 못한다.
    await expect(
      context.repo.updateMembership({
        ...first,
        revokedAt: renewed.signedAt,
        signedAt: after(renewed.signedAt, 1),
      }),
    ).resolves.toBe('STALE')
    await expect(
      context.repo.updateMembership({
        ...renewed,
        signedAt: after(renewed.signedAt, -1),
      }),
    ).resolves.toBe('STALE')
    expect(await vipUntil(userId)).toEqual(renewed.expiresAt)

    const refundedAt = after(renewed.signedAt, 2)
    await context.repo.updateMembership({
      ...renewed,
      revokedAt: refundedAt,
      signedAt: refundedAt,
    })
    expect(await vipUntil(userId)).toBeNull()
    await expect(
      context.repo.readRewardState(userId, DAY, NOW),
    ).resolves.toMatchObject({ vip: null })
  })

  it('does not lose the grace period when the app sends the old receipt', async () => {
    const userId = await newUser()
    const bought = state()
    await context.repo.registerMembership(userId, bought)
    const graceEndsAt = after(bought.expiresAt, 16)
    await context.repo.updateMembership({
      ...bought,
      expiresAt: graceEndsAt,
      signedAt: after(NOW, 30),
    })
    await context.repo.registerMembership(userId, {
      ...bought,
      signedAt: after(NOW, 31),
    })
    expect(await vipUntil(userId)).toEqual(graceEndsAt)
    // 유예가 끝났다는 알림은 만료를 되돌린다.
    await context.repo.updateMembership({
      ...bought,
      signedAt: after(NOW, 47),
    })
    expect(await vipUntil(userId)).toEqual(bought.expiresAt)
  })

  function play(change: Partial<MembershipState> = {}): MembershipState {
    return state({
      store: 'PLAY_STORE',
      purchaseToken: 'play-token',
      willRenew: true,
      ...change,
    })
  }

  it('believes Google at once when a Play subscription is cut short', async () => {
    const userId = await newUser()
    const bought = play()
    await context.repo.registerMembership(userId, bought)
    expect(await vipUntil(userId)).toEqual(bought.expiresAt)
    // 환불되면 만료가 앞당겨져 온다. 앱이 다시 보낸 것이어도 그대로 믿는다.
    const refundedAt = after(NOW, 2)
    await context.repo.registerMembership(userId, {
      ...bought,
      expiresAt: refundedAt,
      willRenew: false,
      signedAt: refundedAt,
    })
    expect(await vipUntil(userId)).toEqual(refundedAt)
  })

  it('ends the plan a member moved away from, even on another account', async () => {
    const [first, second] = [await newUser(), await newUser()]
    const monthly = play()
    await context.repo.registerMembership(first, monthly)
    const yearly = play({
      purchaseToken: 'yearly-token',
      expiresAt: after(NOW, 365),
      replaces: monthly.originalTransactionId,
    })
    await context.repo.registerMembership(second, yearly)
    expect(await vipUntil(second)).toEqual(yearly.expiresAt)
    expect(await vipUntil(first)).toBeNull()
    // 늦게 온 옛 구독의 알림이 되살리지 못하게 만료도 지금으로 온다.
    await context.repo.updateMembership({
      ...monthly,
      expiresAt: NOW,
      signedAt: after(NOW, 1),
    })
    expect(await vipUntil(first)).toEqual(NOW)
  })

  it('finds only the Play subscriptions whose news may have been missed', async () => {
    const check = async (
      change: Partial<MembershipState>,
    ): Promise<string | undefined> => {
      const userId = await newUser()
      await context.repo.registerMembership(userId, play(change))
      const found = await context.repo.findMembershipToCheck(
        userId,
        after(NOW, 10),
      )
      return found?.purchaseToken
    }
    const justNow = after(NOW, 9.99)
    // 살아 있는 것은 하루에 한 번
    await expect(check({})).resolves.toBe('play-token')
    await expect(check({ signedAt: justNow })).resolves.toBeUndefined()
    // 갱신되었어야 하는데 끝난 것
    await expect(check({ expiresAt: after(NOW, 5) })).resolves.toBe(
      'play-token',
    )
    // 스스로 해지한 것, 오래전에 끝난 것, App Store 것은 묻지 않는다.
    await expect(
      check({ expiresAt: after(NOW, 5), willRenew: false }),
    ).resolves.toBeUndefined()
    await expect(
      check({ expiresAt: after(NOW, -60), purchasedAt: after(NOW, -90) }),
    ).resolves.toBeUndefined()
    await expect(check({ store: 'APP_STORE' })).resolves.toBeUndefined()
  })

  it('leaves an unregistered subscription alone', async () => {
    await expect(context.repo.updateMembership(state())).resolves.toBe(
      'UNKNOWN',
    )
    await expect(
      context.repo.registerMembership('nobody', state()),
    ).resolves.toBe('UNKNOWN')
  })
})

it('lists the ledger newest first, page by page, without other people', async () => {
  const userId = await newUser()
  const other = await newUser()
  await context.repo.claimAttendance(other, DAY, NOW)
  await context.repo.claimAttendance(userId, DAY, NOW)
  await context.repo.recordRouletteSpin(userId, DAY, 50)
  await context.repo.grantAdReward(userId, DAY, 'history-ad')
  const first = await context.repo.listPointHistory({ userId, limit: 2 })
  expect(first.items).toHaveLength(2)
  expect(first.nextCursor).not.toBeNull()
  const rest = await context.repo.listPointHistory({
    userId,
    limit: 2,
    cursor: first.nextCursor ?? '',
  })
  expect(rest.nextCursor).toBeNull()
  const kinds = [...first.items, ...rest.items].map((item) => item.kind)
  expect(kinds.sort()).toEqual(['AD_REWARD', 'ATTENDANCE', 'ROULETTE'])
  await expect(
    context.repo.listPointHistory({ userId, limit: 2, cursor: 'broken' }),
  ).rejects.toMatchObject({ code: 'E_FEED_INVALID_CURSOR' })
})

it('erases everything with the member', async () => {
  const userId = await newUser()
  await context.repo.claimAttendance(userId, DAY, NOW)
  await context.repo.unlockEpisodeForUser(userId, await newEpisode(), DAY)
  await context.repo.addWatchTime(userId, DAY, 60, true, NOW)
  await context.repo.registerMembership(userId, {
    store: 'PLAY_STORE',
    purchaseToken: 'token',
    originalTransactionId: randomUUID(),
    productId: VIP_PRODUCTS.yearly,
    environment: 'PRODUCTION',
    purchasedAt: NOW,
    expiresAt: NOW,
    revokedAt: null,
    signedAt: NOW,
  })
  await context.database.user.delete({ where: { id: userId } })
  const where = { userId }
  await expect(
    Promise.all([
      context.database.pointWallet.count({ where }),
      context.database.pointEntry.count({ where }),
      context.database.episodeUnlock.count({ where }),
      context.database.membership.count({ where }),
      context.database.watchDay.count({ where }),
    ]),
  ).resolves.toEqual([0, 0, 0, 0, 0])
})

describe('missions and the new member bonus', () => {
  const later = (minutes: number): Date =>
    new Date(NOW.getTime() + minutes * 60_000)

  it('doubles attendance for a newcomer', async () => {
    const userId = await newUser(new Date(NOW.getTime() - DAY_MS))
    await expect(context.repo.claimAttendance(userId, DAY, NOW)).resolves.toBe(
      20,
    )
    expect(await balanceOf(userId)).toBe(20)
  })

  it('pays the watching bonus only after the time has really passed', async () => {
    const userId = await newUser()
    const claim = () =>
      context.repo.claimMission(userId, 'WATCH_30_MIN', DAY, later(40))
    await expect(claim()).resolves.toEqual({ status: 'NOT_YET' })
    // 동시에 아무리 많이 말해도 첫 여유 90초까지다.
    await times(20, () => context.repo.addWatchTime(userId, DAY, 90, true, NOW))
    await expect(
      context.repo.readRewardState(userId, DAY, NOW),
    ).resolves.toMatchObject({ watch: { watchedSec: 90, homeSec: 90 } })
    await expect(claim()).resolves.toEqual({ status: 'NOT_YET' })

    for (let minute = 1; minute <= 29; minute += 1) {
      await context.repo.addWatchTime(
        userId,
        DAY,
        60,
        minute % 2 === 0,
        later(minute),
      )
    }
    const results = await times(10, claim)
    expect(results.filter((result) => result.status === 'GRANTED')).toEqual([
      { status: 'GRANTED', points: 30 },
    ])
    expect(await balanceOf(userId)).toBe(30)
    await expect(
      context.repo.claimMission(userId, 'HOME_DRAMA_5_MIN', DAY, later(40)),
    ).resolves.toEqual({ status: 'GRANTED', points: 10 })
    await expect(
      context.repo.readRewardState(userId, DAY, NOW),
    ).resolves.toMatchObject({
      missionsClaimed: ['WATCH_30_MIN', 'HOME_DRAMA_5_MIN'],
      earnedToday: 40,
    })
  })

  it('starts the day over, but pays for notifications only once', async () => {
    const userId = await newUser()
    await context.repo.addWatchTime(userId, DAY, 60, false, NOW)
    await expect(
      context.repo.claimMission(userId, 'NOTIFICATIONS_ON', DAY, NOW),
    ).resolves.toEqual({ status: 'GRANTED', points: 50 })
    const tomorrow = '2027-01-01'
    await context.repo.addWatchTime(userId, tomorrow, 30, false, later(1440))
    await expect(
      context.repo.readRewardState(userId, tomorrow, later(1440)),
    ).resolves.toMatchObject({
      watch: { watchedSec: 30 },
      missionsClaimed: ['NOTIFICATIONS_ON'],
      balance: 50,
      earnedToday: 0,
    })
    await expect(
      context.repo.claimMission(userId, 'NOTIFICATIONS_ON', tomorrow, NOW),
    ).resolves.toEqual({ status: 'ALREADY' })
    // 지난 날의 시청 시간은 남기지 않는다.
    await expect(
      context.database.watchDay.count({ where: { userId } }),
    ).resolves.toBe(1)
  })
})

it('rebuilds a balance from the ledger after a bad restore', async () => {
  const [broken, fine] = [await newUser(), await newUser()]
  await givePoints(broken, 120)
  await givePoints(fine, 40)
  await context.database.pointWallet.update({
    where: { userId: broken },
    data: { balance: 9_999 },
  })
  const repairs = await context.repo.repairWallets()
  expect(
    repairs.filter(({ userId }) => [broken, fine].includes(userId)),
  ).toEqual([{ userId: broken, before: 9_999, after: 120 }])
  expect(await balanceOf(broken)).toBe(120)
  await expect(context.repo.repairWallets()).resolves.toEqual([])
})
