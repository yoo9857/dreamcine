import type { StoreEnvironment, StoreKind } from '@aidream/core'

import { db } from '../client.js'
import { executeDb } from '../errors.js'
import { withTransaction, type TransactionClient } from '../tx.js'

/** 스토어가 확인해 준 구독 한 건의 상태. (T21, T22) */
export interface MembershipState {
  readonly store: StoreKind
  /** 스토어 안에서 이 구독을 가리키는 값. Play 는 구매 토큰의 SHA-256 이다. */
  readonly originalTransactionId: string
  /** Play 에만 있다. 상태를 다시 물을 때 쓴다. */
  readonly purchaseToken?: string
  readonly productId: string
  readonly environment: StoreEnvironment
  readonly purchasedAt: Date
  readonly expiresAt: Date
  readonly revokedAt: Date | null
  /** 거래만으로는 알 수 없다. 모르면 비워 두고, 그러면 저장된 값을 지킨다. */
  readonly willRenew?: boolean
  readonly signedAt: Date
  /** 요금제를 바꾸거나 다시 사서 이 구독으로 갈아탄 옛 구독. 그쪽은 끝난 것이다. */
  readonly replaces?: string
}

export type MembershipUpdate =
  /** 반영했다. */
  | 'APPLIED'
  /** 이미 더 새로운 상태를 알고 있다. */
  | 'STALE'
  /** 다른 계정에 묶인 구독이다. */
  | 'OTHER_OWNER'
  /** 아직 아무도 등록하지 않은 구독이거나 없는 사람이다. */
  | 'UNKNOWN'

/** 앱이 산 거래를 이 사람의 구독으로 등록한다. 처음 등록한 사람이 주인이다. */
export function registerMembership(
  userId: string,
  state: MembershipState,
): Promise<MembershipUpdate> {
  return withTransaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    })
    if (user === null) return 'UNKNOWN'
    await tx.membership.createMany({
      data: { ...stored(state), userId, willRenew: state.willRenew ?? true },
      skipDuplicates: true,
    })
    return apply(tx, state, userId)
  })
}

/** 다시 확인할 Play 구독. */
export interface MembershipToCheck {
  readonly userId: string
  readonly purchaseToken: string
}

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
/** 결제가 밀린 구독을 Google 이 붙들어 두는 가장 긴 기간. 그 뒤로는 묻지 않는다. */
const HOLD_DAYS = 60

/**
 * Google 의 알림을 놓쳤을지 모르는 구독. 살아 있는 것은 하루에 한 번, 갱신되었어야
 * 하는데 끝난 것은 한 시간에 한 번 다시 묻는다.
 */
export function findMembershipToCheck(
  userId: string,
  now: Date,
): Promise<MembershipToCheck | null> {
  const before = (ms: number): Date => new Date(now.getTime() - ms)
  return executeDb(async () => {
    const row = await db.membership.findFirst({
      where: {
        userId,
        store: 'PLAY_STORE',
        purchaseToken: { not: null },
        revokedAt: null,
        OR: [
          { expiresAt: { gt: now }, signedAt: { lt: before(DAY_MS) } },
          {
            willRenew: true,
            expiresAt: { lte: now, gt: before(HOLD_DAYS * DAY_MS) },
            signedAt: { lt: before(HOUR_MS) },
          },
        ],
      },
      orderBy: { expiresAt: 'desc' },
      select: { userId: true, purchaseToken: true },
    })
    return row?.purchaseToken == null
      ? null
      : { userId: row.userId, purchaseToken: row.purchaseToken }
  })
}

/** 스토어가 알려 준 변화를 반영한다. */
export function updateMembership(
  state: MembershipState,
): Promise<MembershipUpdate> {
  return withTransaction((tx) => apply(tx, state, null))
}

async function apply(
  tx: TransactionClient,
  state: MembershipState,
  userId: string | null,
): Promise<MembershipUpdate> {
  const { originalTransactionId } = state
  await tx.$queryRaw`
    SELECT id FROM membership
    WHERE original_transaction_id = ${originalTransactionId} FOR UPDATE
  `
  const current = await tx.membership.findUnique({
    where: { originalTransactionId },
  })
  if (current === null) return 'UNKNOWN'
  if (userId !== null && current.userId !== userId) return 'OTHER_OWNER'

  const age = state.purchasedAt.getTime() - current.purchasedAt.getTime()
  if (age < 0 || (age === 0 && state.signedAt < current.signedAt)) {
    return 'STALE'
  }
  // 앱이 보낸 App Store 거래에는 결제 유예 기간이 없다. 알림으로 늘려 둔 만료를 되돌리지 않는다.
  const keepsGrace = state.store === 'APP_STORE' && userId !== null && age === 0
  await tx.membership.update({
    where: { originalTransactionId },
    data: {
      ...stored(state),
      ...(keepsGrace && current.expiresAt > state.expiresAt
        ? { expiresAt: current.expiresAt }
        : {}),
      ...(state.willRenew === undefined ? {} : { willRenew: state.willRenew }),
    },
  })
  if (state.replaces !== undefined) await endReplaced(tx, state)
  await refreshVipUntil(tx, current.userId)
  return 'APPLIED'
}

/** 갈아탄 옛 구독을 끝낸다. 남겨 두면 한 번 낸 돈으로 두 계정이 VIP 가 될 수 있다. */
async function endReplaced(
  tx: TransactionClient,
  state: MembershipState,
): Promise<void> {
  const old = await tx.membership.findUnique({
    where: { originalTransactionId: state.replaces ?? '' },
    select: { id: true, userId: true, revokedAt: true },
  })
  if (old === null || old.revokedAt !== null) return
  await tx.membership.update({
    where: { id: old.id },
    data: { revokedAt: state.signedAt, willRenew: false },
  })
  await refreshVipUntil(tx, old.userId)
}

function stored(
  state: MembershipState,
): Omit<MembershipState, 'willRenew' | 'replaces'> {
  const { willRenew: _willRenew, replaces: _replaces, ...rest } = state
  return rest
}

/**
 * 이름 옆 배지와 재생 권한은 회원 행만 본다. 구독이 바뀔 때마다 여기서 맞춘다.
 * 한 사람의 두 구독이 동시에 바뀌어도 나중 것이 앞의 결과를 보도록 회원 행을 잠근다.
 */
async function refreshVipUntil(
  tx: TransactionClient,
  userId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "user" WHERE id = ${userId} FOR UPDATE`
  const latest = await tx.membership.aggregate({
    where: { userId, revokedAt: null },
    _max: { expiresAt: true },
  })
  await tx.user.update({
    where: { id: userId },
    data: { vipUntil: latest._max.expiresAt },
  })
}
