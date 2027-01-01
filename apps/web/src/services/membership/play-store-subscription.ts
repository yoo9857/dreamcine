import { createHash } from 'node:crypto'

import { AppError, PLAY_VIP } from '@aidream/core'
import type { MembershipState } from '@aidream/db'
import { z } from 'zod'

const BASE_PLANS: ReadonlySet<string> = new Set(PLAY_VIP.basePlans)

/** 우리가 쓰는 칸만 읽는다. 새 칸이나 새 상태가 생겨도 깨지지 않는다. */
const SubscriptionSchema = z.object({
  startTime: z.string().datetime({ offset: true }).optional(),
  subscriptionState: z.string(),
  linkedPurchaseToken: z.string().min(1).optional(),
  acknowledgementState: z.string().optional(),
  externalAccountIdentifiers: z
    .object({ obfuscatedExternalAccountId: z.string().optional() })
    .optional(),
  /** 결제를 시험하는 계정으로 샀으면 빈 칸이라도 들어 있다. */
  testPurchase: z.object({}).passthrough().optional(),
  lineItems: z
    .array(
      z.object({
        productId: z.string(),
        expiryTime: z.string().datetime({ offset: true }).optional(),
        autoRenewingPlan: z
          .object({ autoRenewEnabled: z.boolean().optional() })
          .optional(),
        offerDetails: z
          .object({ basePlanId: z.string().optional() })
          .optional(),
      }),
    )
    .min(1),
})

/**
 * 볼 수 있는 상태. 해지한 사람은 낸 기간이 끝날 때까지, 결제가 밀린 사람은 유예
 * 기간까지 본다. 보류, 일시중지, 결제 대기는 돈을 받지 못한 상태라 여기에 없다.
 */
const ENTITLED: ReadonlySet<string> = new Set([
  'SUBSCRIPTION_STATE_ACTIVE',
  'SUBSCRIPTION_STATE_CANCELED',
  'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
])
const WAITING_FOR_PAYMENT = 'SUBSCRIPTION_STATE_PENDING'

export interface PlaySubscription {
  readonly state: MembershipState
  readonly productId: string
  /** 구매할 때 새긴 회원 값. Play 스토어에서 바로 다시 산 것에는 없을 수 있다. */
  readonly accountToken: string | null
  readonly needsAcknowledgement: boolean
  /** 편의점 결제처럼 아직 돈을 내지 않았다. */
  readonly isWaitingForPayment: boolean
}

function rejected(reason: string, cause?: unknown): AppError {
  return new AppError('E_VALIDATION', { reason: `store-${reason}` }, cause)
}

/** 구매 토큰은 길고 비밀에 가깝다. 구독을 가리킬 때는 이 값을 쓴다. */
export function purchaseTokenId(purchaseToken: string): string {
  return createHash('sha256').update(purchaseToken).digest('hex')
}

/** Google 이 답한 구독에서 VIP 를 읽는다. [now] 는 물어본 때다. */
export function readPlaySubscription(
  payload: unknown,
  purchaseToken: string,
  now: Date,
): PlaySubscription {
  const parsed = SubscriptionSchema.safeParse(payload)
  if (!parsed.success) throw rejected('subscription-invalid', parsed.error)
  const subscription = parsed.data
  const item = subscription.lineItems.find(
    (line) => line.productId === PLAY_VIP.productId,
  )
  if (item === undefined) throw rejected('other-product')
  const basePlan = item.offerDetails?.basePlanId
  if (basePlan !== undefined && !BASE_PLANS.has(basePlan)) {
    throw rejected('other-plan')
  }

  const isEntitled = ENTITLED.has(subscription.subscriptionState)
  const paidUntil =
    item.expiryTime === undefined ? now : new Date(item.expiryTime)
  // 볼 수 없는 상태인데 만료가 미래로 적혀 오면(일시중지, 보류) 지금 끝난 것으로 둔다.
  const expiresAt = isEntitled || paidUntil < now ? paidUntil : now
  return {
    state: {
      store: 'PLAY_STORE',
      originalTransactionId: purchaseTokenId(purchaseToken),
      purchaseToken,
      productId:
        basePlan === undefined
          ? item.productId
          : `${item.productId}:${basePlan}`,
      environment:
        subscription.testPurchase === undefined ? 'PRODUCTION' : 'SANDBOX',
      purchasedAt: new Date(subscription.startTime ?? now),
      expiresAt,
      revokedAt: null,
      willRenew: item.autoRenewingPlan?.autoRenewEnabled ?? false,
      signedAt: now,
      ...(subscription.linkedPurchaseToken === undefined
        ? {}
        : { replaces: purchaseTokenId(subscription.linkedPurchaseToken) }),
    },
    productId: item.productId,
    accountToken:
      subscription.externalAccountIdentifiers?.obfuscatedExternalAccountId?.toLowerCase() ??
      null,
    needsAcknowledgement:
      isEntitled &&
      subscription.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING',
    isWaitingForPayment: subscription.subscriptionState === WAITING_FOR_PAYMENT,
  }
}
