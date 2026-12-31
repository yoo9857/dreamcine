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

async function newUser(): Promise<string> {
  const handle = randomUUID().replaceAll('-', '')
  const user = await context.database.user.create({
    data: { handle, email: `${handle}@example.test`, displayName: handle },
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
      context.repo.claimAttendance(userId, DAY),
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
      context.repo.claimAttendance(userId, '2027-01-01'),
    ).resolves.toBe(10)
    await expect(
      context.repo.claimAttendance(userId, '2027-01-02'),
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
      vip: { expiresAt: bought.expiresAt, willRenew: true },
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
  await context.repo.claimAttendance(other, DAY)
  await context.repo.claimAttendance(userId, DAY)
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
  await context.repo.claimAttendance(userId, DAY)
  await context.repo.unlockEpisodeForUser(userId, await newEpisode(), DAY)
  await context.repo.registerMembership(userId, {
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
    ]),
  ).resolves.toEqual([0, 0, 0, 0])
})
