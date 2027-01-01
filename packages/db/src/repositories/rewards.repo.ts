import {
  MISSIONS,
  REWARD_POLICY,
  boosted,
  creditWatch,
  nextAttendance,
  type AttendanceRecord,
  type MissionKind,
  type PointEntryKind,
  type StoreKind,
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
  /** 산 곳. 관리와 해지는 그 스토어에서만 할 수 있다. */
  readonly store: StoreKind
}

export interface RewardStateRecord {
  readonly balance: number
  /** 오늘 받은 것의 합. 쓴 것은 빼지 않는다. */
  readonly earnedToday: number
  readonly freeUsed: number
  readonly attendance: AttendanceRecord
  readonly spunToday: boolean
  readonly adsToday: number
  /** 지금 유효한 구독. 없으면 `null`. */
  readonly vip: VipRecord | null
  /** 가입한 때. 신규 보너스의 기준이다. 없는 사람이면 `null`. */
  readonly joinedAt: Date | null
  readonly watch: WatchRecord
  /** 이미 받은 보너스. 날마다 하는 것은 오늘 것만 든다. */
  readonly missionsClaimed: readonly MissionKind[]
}

/** 오늘 본 시간(초). */
export interface WatchRecord {
  readonly watchedSec: number
  readonly homeSec: number
}

export type MissionResult =
  | { readonly status: 'GRANTED'; readonly points: number }
  /** 아직 다 채우지 않았거나 이미 받았다. */
  | { readonly status: 'NOT_YET' | 'ALREADY' }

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

const MISSION_KINDS = Object.keys(MISSIONS) as readonly MissionKind[]

/** 날마다 하는 것은 날짜까지, 한 번뿐인 것은 이름만으로 장부에서 하나다. */
function missionKey(kind: MissionKind, day: string): string {
  return MISSIONS[kind].isDaily ? `mission:${kind}:${day}` : `mission:${kind}`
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
    const missionKeys = MISSION_KINDS.map((kind) => missionKey(kind, day))
    const [wallet, earned, spins, adsToday, vip, user, watch, missions] =
      await Promise.all([
        db.pointWallet.findUnique({ where: { userId } }),
        db.pointEntry.aggregate({
          where: { userId, day, amount: { gt: 0 } },
          _sum: { amount: true },
        }),
        db.pointEntry.count({ where: { userId, day, kind: 'ROULETTE' } }),
        db.pointEntry.count({ where: { userId, day, kind: 'AD_REWARD' } }),
        db.membership.findFirst({
          where: { userId, revokedAt: null, expiresAt: { gt: now } },
          orderBy: { expiresAt: 'desc' },
          select: { expiresAt: true, willRenew: true, store: true },
        }),
        db.user.findUnique({
          where: { id: userId },
          select: { createdAt: true },
        }),
        db.watchDay.findUnique({
          where: { userId_day: { userId, day } },
          select: { watchedSec: true, homeSec: true },
        }),
        db.pointEntry.findMany({
          where: { userId, key: { in: missionKeys } },
          select: { key: true },
        }),
      ])
    const claimed = new Set(missions.map((entry) => entry.key))
    return {
      balance: wallet?.balance ?? 0,
      earnedToday: earned._sum.amount ?? 0,
      freeUsed: wallet?.freeUsed ?? 0,
      attendance: {
        streakDay: wallet?.streakDay ?? 0,
        lastDay: wallet?.lastAttendedDay ?? null,
      },
      spunToday: spins > 0,
      adsToday,
      vip,
      joinedAt: user?.createdAt ?? null,
      watch: watch ?? { watchedSec: 0, homeSec: 0 },
      missionsClaimed: MISSION_KINDS.filter((kind) =>
        claimed.has(missionKey(kind, day)),
      ),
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
  operation: (
    tx: TransactionClient,
    wallet: Wallet,
    joinedAt: Date,
  ) => Promise<T>,
): Promise<T | null> {
  return withTransaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { createdAt: true },
    })
    if (user === null) return null
    await tx.pointWallet.createMany({ data: { userId }, skipDuplicates: true })
    const [wallet] = await tx.$queryRaw<Wallet[]>`
      SELECT balance, free_used AS "freeUsed", streak_day AS "streakDay",
             last_attended_day AS "lastAttendedDay"
      FROM point_wallet WHERE user_id = ${userId} FOR UPDATE
    `
    return wallet === undefined ? null : operation(tx, wallet, user.createdAt)
  })
}

/** 오늘 받은 포인트. 이미 출석했으면 0. */
export async function claimAttendance(
  userId: string,
  day: string,
  now: Date,
): Promise<number> {
  const points = await withWallet(userId, async (tx, wallet, joinedAt) => {
    const next = nextAttendance(
      { streakDay: wallet.streakDay, lastDay: wallet.lastAttendedDay },
      day,
    )
    if (next === null) return 0
    const amount = boosted(next.points, joinedAt, now)
    await addOnce(tx, {
      userId,
      day,
      key: `attendance:${day}`,
      kind: 'ATTENDANCE',
      amount,
    })
    await tx.pointWallet.update({
      where: { userId },
      data: { streakDay: next.streakDay, lastAttendedDay: day },
    })
    return amount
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

/** 본 시간을 더한다. 실제로 흐른 시간을 넘는 몫은 버린다. */
export async function addWatchTime(
  userId: string,
  day: string,
  seconds: number,
  isHomeDrama: boolean,
  now: Date,
): Promise<WatchRecord> {
  const record = await withWallet(userId, async (tx) => {
    const where = { userId_day: { userId, day } }
    const today = await tx.watchDay.findUnique({ where })
    // 지난 날의 것은 쓸 데가 없다. 그날의 첫 기록 때 함께 지운다.
    if (today === null) {
      await tx.watchDay.deleteMany({ where: { userId, day: { lt: day } } })
    }
    const { granted, countedUntil } = creditWatch(
      today?.countedUntil ?? null,
      seconds,
      now,
    )
    const added = { watchedSec: granted, homeSec: isHomeDrama ? granted : 0 }
    return tx.watchDay.upsert({
      where,
      create: { userId, day, countedUntil, ...added },
      update: {
        countedUntil,
        watchedSec: { increment: added.watchedSec },
        homeSec: { increment: added.homeSec },
      },
      select: { watchedSec: true, homeSec: true },
    })
  })
  return record ?? { watchedSec: 0, homeSec: 0 }
}

/** 채운 양을 화면의 단위(분)로. 알림을 켠 것은 앱만 알 수 있어 받을 때 1 로 친다. */
export function missionProgress(kind: MissionKind, watch: WatchRecord): number {
  switch (kind) {
    case 'WATCH_30_MIN':
      return Math.min(MISSIONS[kind].goal, Math.floor(watch.watchedSec / 60))
    case 'HOME_DRAMA_5_MIN':
      return Math.min(MISSIONS[kind].goal, Math.floor(watch.homeSec / 60))
    case 'NOTIFICATIONS_ON':
      return 0
  }
}

/** 다 채운 보너스를 준다. 채웠는지는 서버가 센 시간으로 본다. */
export async function claimMission(
  userId: string,
  kind: MissionKind,
  day: string,
  now: Date,
): Promise<MissionResult> {
  const result = await withWallet(
    userId,
    async (tx, _wallet, joinedAt): Promise<MissionResult> => {
      const key = missionKey(kind, day)
      if (await hasEntry(tx, userId, key)) return { status: 'ALREADY' }
      const rule = MISSIONS[kind]
      if (kind !== 'NOTIFICATIONS_ON') {
        const watch = await tx.watchDay.findUnique({
          where: { userId_day: { userId, day } },
          select: { watchedSec: true, homeSec: true },
        })
        if (watch === null || missionProgress(kind, watch) < rule.goal) {
          return { status: 'NOT_YET' }
        }
      }
      const amount = rule.isBoosted
        ? boosted(rule.points, joinedAt, now)
        : rule.points
      await addOnce(tx, { userId, day, key, kind: 'MISSION', amount })
      return { status: 'GRANTED', points: amount }
    },
  )
  return result ?? { status: 'NOT_YET' }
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

export interface WalletRepair {
  readonly userId: string
  readonly before: number
  readonly after: number
}

/**
 * 잔액을 장부의 합으로 되돌린다. 둘은 늘 함께 바뀌므로 어긋날 일이 없지만, 백업에서
 * 되살리거나 손으로 고친 뒤에는 장부가 정답이다. 고친 것을 돌려준다.
 */
export function repairWallets(): Promise<WalletRepair[]> {
  return executeDb(
    () => db.$queryRaw<WalletRepair[]>`
      WITH ledger AS (
        SELECT w.user_id, w.balance AS before,
               GREATEST(0, COALESCE(SUM(e.amount), 0))::int AS after
        FROM point_wallet w LEFT JOIN point_entry e ON e.user_id = w.user_id
        GROUP BY w.user_id
      )
      UPDATE point_wallet w SET balance = l.after, updated_at = now() AT TIME ZONE 'UTC'
      FROM ledger l
      WHERE l.user_id = w.user_id AND l.before <> l.after AND w.balance = l.before
      RETURNING w.user_id AS "userId", l.before, l.after
    `,
  )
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
