import { AppError, VIP_PRODUCTS } from '@aidream/core'
import type { MembershipState } from '@aidream/db'
import { z } from 'zod'

const VIP_PRODUCT_IDS: ReadonlySet<string> = new Set(
  Object.values(VIP_PRODUCTS),
)

/** 우리가 쓰는 칸만 읽는다. 새 칸이 생겨도 깨지지 않는다. */
const TransactionSchema = z.object({
  originalTransactionId: z.string().min(1).max(64),
  bundleId: z.string(),
  productId: z.string(),
  type: z.string(),
  inAppOwnershipType: z.string(),
  environment: z.enum(['Production', 'Sandbox']),
  purchaseDate: z.number().int().positive(),
  expiresDate: z.number().int().positive(),
  signedDate: z.number().int().positive(),
  revocationDate: z.number().int().positive().optional(),
  appAccountToken: z.string().uuid().optional(),
  /** 다른 상품으로 갈아타 더는 쓰이지 않는 거래. */
  isUpgraded: z.boolean().optional(),
})

const RenewalSchema = z.object({
  originalTransactionId: z.string(),
  autoRenewStatus: z.number().int(),
  gracePeriodExpiresDate: z.number().int().positive().optional(),
})

export interface VipTransaction {
  readonly state: MembershipState
  readonly accountToken: string | null
  readonly isUpgraded: boolean
}

function rejected(reason: string, cause?: unknown): AppError {
  return new AppError('E_VALIDATION', { reason: `store-${reason}` }, cause)
}

/** 이 앱에 VIP 상품을 등록하지 않은 서버면 `null`. */
export function appStoreBundleId(): string | null {
  const value = process.env.APP_STORE_BUNDLE_ID?.trim()
  return value === undefined || value === '' ? null : value
}

/**
 * 서명을 확인한 거래에서 VIP 구독을 읽는다.
 *
 * 샌드박스 거래도 받는다. 심사관과 TestFlight 는 운영 서버를 상대로 샌드박스에서
 * 산다. 어디서 산 것인지는 구독에 남긴다.
 */
export function readVipTransaction(
  payload: unknown,
  bundleId: string,
): VipTransaction {
  const parsed = TransactionSchema.safeParse(payload)
  if (!parsed.success) throw rejected('transaction-invalid', parsed.error)
  const item = parsed.data
  if (item.bundleId !== bundleId) throw rejected('other-app')
  if (
    !VIP_PRODUCT_IDS.has(item.productId) ||
    item.type !== 'Auto-Renewable Subscription'
  ) {
    throw rejected('other-product')
  }
  if (item.inAppOwnershipType !== 'PURCHASED') throw rejected('not-purchased')

  return {
    state: {
      store: 'APP_STORE',
      originalTransactionId: item.originalTransactionId,
      productId: item.productId,
      environment: item.environment === 'Production' ? 'PRODUCTION' : 'SANDBOX',
      purchasedAt: new Date(item.purchaseDate),
      expiresAt: new Date(item.expiresDate),
      revokedAt:
        item.revocationDate === undefined
          ? null
          : new Date(item.revocationDate),
      signedAt: new Date(item.signedDate),
    },
    accountToken: item.appAccountToken?.toLowerCase() ?? null,
    isUpgraded: item.isUpgraded ?? false,
  }
}

/** 갱신 정보를 얹는다. 결제가 밀려도 유예 기간에는 계속 볼 수 있다. */
export function withRenewal(
  state: MembershipState,
  payload: unknown,
): MembershipState {
  const parsed = RenewalSchema.safeParse(payload)
  if (!parsed.success) throw rejected('renewal-invalid', parsed.error)
  const renewal = parsed.data
  if (renewal.originalTransactionId !== state.originalTransactionId) {
    throw rejected('renewal-mismatch')
  }
  const graceEndsAt = renewal.gracePeriodExpiresDate ?? 0
  return {
    ...state,
    willRenew: renewal.autoRenewStatus === 1 && state.revokedAt === null,
    expiresAt: new Date(Math.max(state.expiresAt.getTime(), graceEndsAt)),
  }
}
