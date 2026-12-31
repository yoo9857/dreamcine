import {
  REWARD_POLICY,
  nextAttendance,
  type AttendanceRecord,
  type PointEntryKind,
} from '@aidream/core'

import { db } from '../client.js'
import { executeDb } from '../errors.js'
import { withTransaction, type TransactionClient } from '../tx.js'

/**
 * 포인트의 원장. (T21)
 *
 * 쌓거나 쓰는 함수는 모두 `withWallet` 을 거친다. 지갑 행을 잠그므로 한 사람의
 * 요청은 차례로 처리되고, 장부의 `key` 가 같은 일을 두 번 적지 못하게 한다.
 * 규칙의 숫자는 `REWARD_POLICY` 에만 있다.
 */

export interface VipRecord {
  readonly expiresAt: Date
  readonly willRenew: boolean
}

export interface RewardStateRecord {
  readonly balance: number
  readonly freeUsed: number
  readonly attendance: AttendanceRecord
  readonly spunToday: boolean
  readonly adsToday: number
  /** 지금 유효한 구독. 없으면 `null`. */
  readonly vip: VipRecord | null
}

export type AdRewardResult =
  | 'GRANTED'
  | 'DUPLICATE'
  | 'DAILY_MAX'
  | 'UNKNOWN_USER'

export interface UnlockResult {
  readonly isOpen: boolean
  readonly spent: 'NONE' | 'FREE' | 'POINTS'
}

export interface EpisodeAccessRecord {
  readonly isUnlocked: boolean
  readonly vipUntil: Date | null
}

interface Wallet {
  readonly balance: number
  readonly freeUsed: number
  readonly streakDay: number
  readonly lastAttendedDay: string | null
}

export function readRewardState(
  userId: string,
  day: string,
  now: Date,
): Promise<RewardStateRecord> {
  return executeDb(async () => {
    const [wallet, spins, adsToday, vip] = await Promise.all([
      db.pointWallet.findUnique({ where: { userId } }),
      db.pointEntry.count({ where: { userId, day, kind: 'ROULETTE' } }),
      db.pointEntry.count({ where: { userId, day, kind: 'AD_REWARD' } }),
      db.membership.findFirst({
        where: { userId, revokedAt: null, expiresAt: { gt: now } },
        orderBy: { expiresAt: 'desc' },
        select: { expiresAt: true, willRenew: true },
      }),
    ])
    return {
      balance: wallet?.balance ?? 0,
      freeUsed: wallet?.freeUsed ?? 0,
      attendance: {
        streakDay: wallet?.streakDay ?? 0,
        lastDay: wallet?.lastAttendedDay ?? null,
      },
      spunToday: spins > 0,
      adsToday,
      vip,
    }
  })
}

/**
 * 지갑을 만들고 잠근 뒤 `operation` 을 실행한다. 탈퇴했거나 없는 사람이면 `null`.
 *
 * 잠금을 얻은 다음에 읽는 값은 앞선 요청이 끝낸 결과다. 그래서 `operation` 안의
 * "이미 했는가" 검사는 동시에 들어온 요청에도 맞다.
 */
function withWallet<T>(
  userId: string,
  operation: (tx: TransactionClient, wallet: Wallet) => Promise<T>,
): Promise<T | null> {
  return withTransaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    })
    if (user === null) return null
    await tx.pointWallet.createMany({ data: { userId }, skipDuplicates: true })
    const [wallet] = await tx.$queryRaw<Wallet[]>`
      SELECT balance, free_used AS "freeUsed", streak_day AS "streakDay",
             last_attended_day AS "lastAttendedDay"
      FROM point_wallet WHERE user_id = ${userId} FOR UPDATE
    `
    return wallet === undefined ? null : operation(tx, wallet)
  })
}

/** 오늘 받은 포인트. 이미 출석했으면 0. */
export async function claimAttendance(
  userId: string,
  day: string,
): Promise<number> {
  const points = await withWallet(userId, async (tx, wallet) => {
    const next = nextAttendance(
      { streakDay: wallet.streakDay, lastDay: wallet.lastAttendedDay },
      day,
    )
    if (next === null) return 0
    await addOnce(tx, {
      userId,
      day,
      key: `attendance:${day}`,
      kind: 'ATTENDANCE',
      amount: next.points,
    })
    await tx.pointWallet.update({
      where: { userId },
      data: { streakDay: next.streakDay, lastAttendedDay: day },
    })
    return next.points
  })
  return points ?? 0
}

/** 뽑은 결과를 적는다. 오늘 이미 돌렸으면 아무것도 하지 않고 거짓을 준다. */
export async function recordRouletteSpin(
  userId: string,
  day: string,
  points: number,
): Promise<boolean> {
  const isRecorded = await withWallet(userId, (tx) =>
    addOnce(tx, {
      userId,
      day,
      key: `roulette:${day}`,
      kind: 'ROULETTE',
      amount: points,
    }),
  )
  return isRecorded ?? false
}

export async function grantAdReward(
  userId: string,
  day: string,
  transactionId: string,
): Promise<AdRewardResult> {
  const result = await withWallet(
    userId,
    async (tx): Promise<AdRewardResult> => {
      const key = `ad:${transactionId}`
      if (await hasEntry(tx, userId, key)) return 'DUPLICATE'
      const watched = await tx.pointEntry.count({
        where: { userId, day, kind: 'AD_REWARD' },
      })
      if (watched >= REWARD_POLICY.AD_DAILY_MAX) return 'DAILY_MAX'
      await addOnce(tx, {
        userId,
        day,
        key,
        kind: 'AD_REWARD',
        amount: REWARD_POLICY.AD_POINTS,
      })
      return 'GRANTED'
    },
  )
  return result ?? 'UNKNOWN_USER'
}

/** 무료 편수를 먼저 쓰고, 다 썼으면 포인트로 연다. 모자라면 아무것도 쓰지 않는다. */
export async function unlockEpisodeForUser(
  userId: string,
  episodeId: string,
  day: string,
): Promise<UnlockResult> {
  const result = await withWallet(
    userId,
    async (tx, wallet): Promise<UnlockResult> => {
      const opened = await tx.episodeUnlock.findUnique({
        where: { userId_episodeId: { userId, episodeId } },
        select: { userId: true },
      })
      if (opened !== null) return { isOpen: true, spent: 'NONE' }

      if (wallet.freeUsed < REWARD_POLICY.FREE_EPISODES) {
        await tx.episodeUnlock.create({
          data: { userId, episodeId, source: 'FREE' },
        })
        await tx.pointWallet.update({
          where: { userId },
          data: { freeUsed: { increment: 1 } },
        })
        return { isOpen: true, spent: 'FREE' }
      }

      if (wallet.balance < REWARD_POLICY.EPISODE_COST) {
        return { isOpen: false, spent: 'NONE' }
      }
      await tx.episodeUnlock.create({
        data: { userId, episodeId, source: 'POINTS' },
      })
      await addOnce(tx, {
        userId,
        day,
        key: `unlock:${episodeId}`,
        kind: 'EPISODE_UNLOCK',
        amount: -REWARD_POLICY.EPISODE_COST,
        episodeId,
      })
      return { isOpen: true, spent: 'POINTS' }
    },
  )
  return result ?? { isOpen: false, spent: 'NONE' }
}

export function findEpisodeAccess(
  userId: string,
  episodeId: string,
): Promise<EpisodeAccessRecord> {
  return executeDb(async () => {
    const [user, unlock] = await Promise.all([
      db.user.findUnique({ where: { id: userId }, select: { vipUntil: true } }),
      db.episodeUnlock.findUnique({
        where: { userId_episodeId: { userId, episodeId } },
        select: { userId: true },
      }),
    ])
    return { isUnlocked: unlock !== null, vipUntil: user?.vipUntil ?? null }
  })
}

interface NewEntry {
  readonly userId: string
  readonly day: string
  readonly key: string
  readonly kind: PointEntryKind
  readonly amount: number
  readonly episodeId?: string
}

async function hasEntry(
  tx: TransactionClient,
  userId: string,
  key: string,
): Promise<boolean> {
  const entry = await tx.pointEntry.findUnique({
    where: { userId_key: { userId, key } },
    select: { id: true },
  })
  return entry !== null
}

/** 장부에 적고 잔액을 옮긴다. 둘은 늘 함께 바뀐다. */
async function addOnce(
  tx: TransactionClient,
  entry: NewEntry,
): Promise<boolean> {
  if (await hasEntry(tx, entry.userId, entry.key)) return false
  await tx.pointEntry.create({ data: entry })
  await tx.pointWallet.update({
    where: { userId: entry.userId },
    data: { balance: { increment: entry.amount } },
  })
  return true
}
