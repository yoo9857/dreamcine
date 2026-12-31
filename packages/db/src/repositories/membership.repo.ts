import type { StoreEnvironment } from '@aidream/core'

import { withTransaction, type TransactionClient } from '../tx.js'

/** 앱스토어가 서명한 구독 한 건의 상태. (T21) */
export interface MembershipState {
  readonly originalTransactionId: string
  readonly productId: string
  readonly environment: StoreEnvironment
  readonly purchasedAt: Date
  readonly expiresAt: Date
  readonly revokedAt: Date | null
  /** 거래만으로는 알 수 없다. 모르면 비워 두고, 그러면 저장된 값을 지킨다. */
  readonly willRenew?: boolean
  readonly signedAt: Date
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

/** 앱스토어가 알려 준 변화를 반영한다. */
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
  // 앱이 보낸 거래에는 결제 유예 기간이 없다. 알림으로 늘려 둔 만료를 되돌리지 않는다.
  const keepsGrace = userId !== null && age === 0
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
  await refreshVipUntil(tx, current.userId)
  return 'APPLIED'
}

function stored(state: MembershipState): Omit<MembershipState, 'willRenew'> {
  const { willRenew: _willRenew, ...rest } = state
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
