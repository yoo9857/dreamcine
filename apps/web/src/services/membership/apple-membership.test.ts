import { AppError, VIP_PRODUCTS, type Rewards } from '@aidream/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { routeSessionFixture } from '@/src/test-support/session-fixtures'

import {
  handleAppStoreNotification,
  type AppStoreNotificationDependencies,
} from './handle-app-store-notification'
import {
  registerAppleMembership,
  type RegisterAppleMembershipDependencies,
} from './register-apple-membership'
import { storeAccountToken } from './store-account-token'

const NOW = new Date('2026-12-31T00:00:00.000Z')
const SESSION = routeSessionFixture()
const DAY = 24 * 60 * 60 * 1000
const BUNDLE = 'kr.signpost.ilog'
const REWARDS = { balance: 0 } as Rewards

const TRANSACTION = {
  transactionId: '2000',
  originalTransactionId: '1000',
  bundleId: BUNDLE,
  productId: VIP_PRODUCTS.monthly,
  type: 'Auto-Renewable Subscription',
  inAppOwnershipType: 'PURCHASED',
  environment: 'Production',
  purchaseDate: NOW.getTime() - DAY,
  expiresDate: NOW.getTime() + 29 * DAY,
  signedDate: NOW.getTime(),
  appAccountToken: storeAccountToken(SESSION.userId).toUpperCase(),
}

function registering(
  payload: unknown,
  overrides: Partial<RegisterAppleMembershipDependencies> = {},
): RegisterAppleMembershipDependencies {
  return {
    verify: () => payload,
    register: vi.fn().mockResolvedValue('APPLIED'),
    rewards: vi.fn().mockResolvedValue(REWARDS),
    ...overrides,
  }
}

function register(
  dependencies: RegisterAppleMembershipDependencies,
): Promise<Rewards> {
  return registerAppleMembership(
    SESSION,
    { signedTransaction: 'jws' },
    NOW,
    dependencies,
  )
}

beforeEach(() => {
  vi.stubEnv('REWARDS_ENABLED', 'true')
  vi.stubEnv('APP_STORE_BUNDLE_ID', BUNDLE)
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('registerAppleMembership', () => {
  it('stores what Apple signed for this member', async () => {
    const deps = registering(TRANSACTION)
    await expect(register(deps)).resolves.toBe(REWARDS)
    expect(deps.register).toHaveBeenCalledWith(SESSION.userId, {
      store: 'APP_STORE',
      originalTransactionId: '1000',
      productId: VIP_PRODUCTS.monthly,
      environment: 'PRODUCTION',
      purchasedAt: new Date(TRANSACTION.purchaseDate),
      expiresAt: new Date(TRANSACTION.expiresDate),
      revokedAt: null,
      signedAt: NOW,
    })
  })

  it('accepts sandbox purchases and marks them, because App Review buys there', async () => {
    const deps = registering({ ...TRANSACTION, environment: 'Sandbox' })
    await register(deps)
    expect(deps.register).toHaveBeenCalledWith(
      SESSION.userId,
      expect.objectContaining({ environment: 'SANDBOX' }),
    )
  })

  it('keeps the refund date so that VIP turns off', async () => {
    const deps = registering({
      ...TRANSACTION,
      revocationDate: NOW.getTime() - 1000,
    })
    await register(deps)
    expect(deps.register).toHaveBeenCalledWith(
      SESSION.userId,
      expect.objectContaining({ revokedAt: new Date(NOW.getTime() - 1000) }),
    )
  })

  it.each([
    ['another app', { bundleId: 'com.other.app' }],
    ['another product', { productId: 'kr.signpost.ilog.coins' }],
    ['a one-time purchase', { type: 'Consumable' }],
    ['a family member’s purchase', { inAppOwnershipType: 'FAMILY_SHARED' }],
    ['the Xcode test store', { environment: 'Xcode' }],
    ['another member', { appAccountToken: storeAccountToken('somebody') }],
    ['no expiry', { expiresDate: undefined }],
  ])('rejects a transaction of %s', async (_name, change) => {
    const deps = registering({ ...TRANSACTION, ...change })
    await expect(register(deps)).rejects.toMatchObject({ code: 'E_VALIDATION' })
    expect(deps.register).not.toHaveBeenCalled()
  })

  it('rejects a subscription already tied to another account', async () => {
    const { appAccountToken: _token, ...unmarked } = TRANSACTION
    const deps = registering(unmarked, {
      register: vi.fn().mockResolvedValue('OTHER_OWNER'),
    })
    await expect(register(deps)).rejects.toMatchObject({ code: 'E_VALIDATION' })
  })

  it('skips the leftover of a plan change', async () => {
    const deps = registering({ ...TRANSACTION, isUpgraded: true })
    await expect(register(deps)).resolves.toBe(REWARDS)
    expect(deps.register).not.toHaveBeenCalled()
  })

  it('does not exist while the switch or the bundle id is off', async () => {
    vi.stubEnv('APP_STORE_BUNDLE_ID', '')
    await expect(register(registering(TRANSACTION))).rejects.toMatchObject({
      code: 'E_NOT_FOUND',
    })
    vi.stubEnv('REWARDS_ENABLED', 'false')
    await expect(register(registering(TRANSACTION))).rejects.toMatchObject({
      code: 'E_NOT_FOUND',
    })
  })
})

describe('handleAppStoreNotification', () => {
  const RENEWAL = {
    originalTransactionId: '1000',
    autoRenewStatus: 1,
    signedDate: NOW.getTime(),
  }

  function notified(
    signed: Record<string, unknown>,
    update = vi.fn().mockResolvedValue('APPLIED'),
  ): AppStoreNotificationDependencies {
    return {
      verify: (jws) => {
        if (!(jws in signed)) throw new AppError('E_VALIDATION')
        return signed[jws]
      },
      update,
    }
  }

  const body = (data?: Record<string, string>): Record<string, unknown> => ({
    notificationType: 'DID_RENEW',
    notificationUUID: 'uuid',
    signedDate: NOW.getTime(),
    ...(data === undefined ? {} : { data }),
  })
  const both = body({ signedTransactionInfo: 'tx', signedRenewalInfo: 'renew' })

  it('applies the transaction together with the renewal', async () => {
    const deps = notified({ all: both, tx: TRANSACTION, renew: RENEWAL })
    await expect(handleAppStoreNotification('all', deps)).resolves.toBe(
      'APPLIED',
    )
    expect(deps.update).toHaveBeenCalledWith(
      expect.objectContaining({
        willRenew: true,
        expiresAt: new Date(TRANSACTION.expiresDate),
      }),
    )
  })

  it('keeps VIP on during the billing grace period', async () => {
    const graceEndsAt = TRANSACTION.expiresDate + 16 * DAY
    const deps = notified({
      all: both,
      tx: TRANSACTION,
      renew: { ...RENEWAL, gracePeriodExpiresDate: graceEndsAt },
    })
    await handleAppStoreNotification('all', deps)
    expect(deps.update).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: new Date(graceEndsAt) }),
    )
  })

  it.each([
    ['a cancelled renewal', {}, { autoRenewStatus: 0 }],
    ['a refund', { revocationDate: NOW.getTime() }, {}],
  ])('says it will not renew after %s', async (_name, change, renewal) => {
    const deps = notified({
      all: both,
      tx: { ...TRANSACTION, ...change },
      renew: { ...RENEWAL, ...renewal },
    })
    await handleAppStoreNotification('all', deps)
    expect(deps.update).toHaveBeenCalledWith(
      expect.objectContaining({ willRenew: false }),
    )
  })

  it('answers the test notification, which has no transaction', async () => {
    const deps = notified({ all: body() })
    await expect(handleAppStoreNotification('all', deps)).resolves.toBe(
      'NO_TRANSACTION',
    )
    expect(deps.update).not.toHaveBeenCalled()
  })

  it.each([
    ['the outer signature', {}],
    ['the inner transaction', { all: both, renew: RENEWAL }],
    ['the renewal', { all: both, tx: TRANSACTION }],
  ])('rejects the notification when %s is forged', async (_name, signed) => {
    const deps = notified(signed)
    await expect(handleAppStoreNotification('all', deps)).rejects.toMatchObject(
      { code: 'E_VALIDATION' },
    )
    expect(deps.update).not.toHaveBeenCalled()
  })

  it('rejects a renewal that belongs to another subscription', async () => {
    const deps = notified({
      all: both,
      tx: TRANSACTION,
      renew: { ...RENEWAL, originalTransactionId: '999' },
    })
    await expect(handleAppStoreNotification('all', deps)).rejects.toMatchObject(
      { code: 'E_VALIDATION' },
    )
  })
})
