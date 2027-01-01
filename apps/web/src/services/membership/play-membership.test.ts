import { AppError, PLAY_VIP, type Rewards } from '@aidream/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { routeSessionFixture } from '@/src/test-support/session-fixtures'

import {
  handlePlayNotification,
  verifyPlaySender,
  type PlayNotificationDependencies,
} from './handle-play-notification'
import type { PlayStoreClient } from './play-store-client'
import {
  purchaseTokenId,
  readPlaySubscription,
} from './play-store-subscription'
import { recheckPlayMembership } from './recheck-play-membership'
import {
  registerPlayMembership,
  type RegisterPlayMembershipDependencies,
} from './register-play-membership'
import { storeAccountToken } from './store-account-token'

const NOW = new Date('2027-01-01T00:00:00.000Z')
const SESSION = routeSessionFixture()
const TOKEN = 'purchase-token'
const REWARDS = { balance: 0 } as Rewards

const SUBSCRIPTION = {
  kind: 'androidpublisher#subscriptionPurchaseV2',
  startTime: '2026-12-31T23:59:00.123Z',
  regionCode: 'KR',
  subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
  acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
  externalAccountIdentifiers: {
    obfuscatedExternalAccountId: storeAccountToken(SESSION.userId),
  },
  lineItems: [
    {
      productId: PLAY_VIP.productId,
      expiryTime: '2027-01-31T23:59:00Z',
      autoRenewingPlan: { autoRenewEnabled: true },
      offerDetails: { basePlanId: 'monthly' },
    },
  ],
}

function clientOf(payload: unknown): PlayStoreClient {
  return {
    read: vi.fn().mockResolvedValue(payload),
    acknowledge: vi.fn().mockResolvedValue(undefined),
  }
}

function registering(
  payload: unknown,
  overrides: Partial<RegisterPlayMembershipDependencies> = {},
): RegisterPlayMembershipDependencies {
  return {
    client: clientOf(payload),
    register: vi.fn().mockResolvedValue('APPLIED'),
    rewards: vi.fn().mockResolvedValue(REWARDS),
    ...overrides,
  }
}

const register = (
  dependencies: RegisterPlayMembershipDependencies,
): Promise<Rewards> =>
  registerPlayMembership(SESSION, { purchaseToken: TOKEN }, NOW, dependencies)

beforeEach(() => {
  vi.stubEnv('REWARDS_ENABLED', 'true')
  vi.stubEnv('PLAY_PACKAGE_NAME', 'kr.signpost.ilog')
  vi.stubEnv('PLAY_SERVICE_ACCOUNT_EMAIL', 'play@ilog.test')
  vi.stubEnv('PLAY_SERVICE_ACCOUNT_PRIVATE_KEY', 'key')
  vi.stubEnv('PLAY_NOTIFICATIONS_AUDIENCE', 'https://ilog.test/play')
  vi.stubEnv('PLAY_NOTIFICATIONS_EMAIL', 'Push@ilog.test')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('registerPlayMembership', () => {
  it('stores what Google answered, then acknowledges the purchase', async () => {
    const deps = registering(SUBSCRIPTION)
    await expect(register(deps)).resolves.toBe(REWARDS)
    expect(deps.register).toHaveBeenCalledWith(SESSION.userId, {
      store: 'PLAY_STORE',
      originalTransactionId: purchaseTokenId(TOKEN),
      purchaseToken: TOKEN,
      productId: `${PLAY_VIP.productId}:monthly`,
      environment: 'PRODUCTION',
      purchasedAt: new Date(SUBSCRIPTION.startTime),
      expiresAt: new Date('2027-01-31T23:59:00Z'),
      revokedAt: null,
      willRenew: true,
      signedAt: NOW,
    })
    expect(deps.client.acknowledge).toHaveBeenCalledWith(
      expect.anything(),
      PLAY_VIP.productId,
      TOKEN,
    )
  })

  it('does not acknowledge money for a purchase it could not store', async () => {
    const deps = registering(SUBSCRIPTION, {
      register: vi.fn().mockRejectedValue(new Error('db down')),
    })
    await expect(register(deps)).rejects.toThrow('db down')
    expect(deps.client.acknowledge).not.toHaveBeenCalled()
  })

  it('keeps VIP on when only the acknowledgement fails', async () => {
    const deps = registering(SUBSCRIPTION)
    vi.mocked(deps.client.acknowledge).mockRejectedValue(new Error('later'))
    await expect(register(deps)).resolves.toBe(REWARDS)
  })

  it.each([
    [
      'another member',
      {
        externalAccountIdentifiers: {
          obfuscatedExternalAccountId: storeAccountToken('somebody'),
        },
      },
    ],
    ['another product', { lineItems: [{ productId: 'coins' }] }],
    [
      'an unknown plan',
      {
        lineItems: [
          {
            ...SUBSCRIPTION.lineItems[0],
            offerDetails: { basePlanId: 'lifetime' },
          },
        ],
      },
    ],
    ['an answer it cannot read', { lineItems: [] }],
  ])('rejects %s', async (_name, change) => {
    const deps = registering({ ...SUBSCRIPTION, ...change })
    await expect(register(deps)).rejects.toMatchObject({ code: 'E_VALIDATION' })
    expect(deps.register).not.toHaveBeenCalled()
    expect(deps.client.acknowledge).not.toHaveBeenCalled()
  })

  it('rejects a made-up token and a subscription someone else owns', async () => {
    await expect(register(registering(null))).rejects.toMatchObject({
      detail: { reason: 'store-token-unknown' },
    })
    const owned = registering(
      { ...SUBSCRIPTION, externalAccountIdentifiers: undefined },
      { register: vi.fn().mockResolvedValue('OTHER_OWNER') },
    )
    await expect(register(owned)).rejects.toMatchObject({
      detail: { reason: 'store-other-account' },
    })
    expect(owned.client.acknowledge).not.toHaveBeenCalled()
  })

  it('waits for cash that has not been paid yet', async () => {
    const deps = registering({
      ...SUBSCRIPTION,
      subscriptionState: 'SUBSCRIPTION_STATE_PENDING',
    })
    await expect(register(deps)).resolves.toBe(REWARDS)
    expect(deps.register).not.toHaveBeenCalled()
    expect(deps.client.acknowledge).not.toHaveBeenCalled()
  })

  it('is hidden until the server can ask Google', async () => {
    vi.stubEnv('PLAY_SERVICE_ACCOUNT_PRIVATE_KEY', '')
    await expect(register(registering(SUBSCRIPTION))).rejects.toMatchObject({
      code: 'E_NOT_FOUND',
    })
  })
})

describe('readPlaySubscription', () => {
  const read = (change: Record<string, unknown>) =>
    readPlaySubscription({ ...SUBSCRIPTION, ...change }, TOKEN, NOW)

  it.each([
    ['SUBSCRIPTION_STATE_ACTIVE', true],
    ['SUBSCRIPTION_STATE_CANCELED', true],
    ['SUBSCRIPTION_STATE_IN_GRACE_PERIOD', true],
    ['SUBSCRIPTION_STATE_ON_HOLD', false],
    ['SUBSCRIPTION_STATE_PAUSED', false],
    ['SUBSCRIPTION_STATE_EXPIRED', false],
    ['SUBSCRIPTION_STATE_SOMETHING_NEW', false],
  ])('%s can watch: %s', (subscriptionState, canWatch) => {
    const { expiresAt } = read({ subscriptionState }).state
    expect(expiresAt > NOW).toBe(canWatch)
  })

  it('marks test purchases and the plan that was replaced', () => {
    expect(
      read({ testPurchase: {}, linkedPurchaseToken: 'old' }).state,
    ).toMatchObject({
      environment: 'SANDBOX',
      replaces: purchaseTokenId('old'),
    })
  })
})

describe('handlePlayNotification', () => {
  const message = (notification: Record<string, unknown>): string =>
    Buffer.from(
      JSON.stringify({
        version: '1.0',
        packageName: 'kr.signpost.ilog',
        ...notification,
      }),
    ).toString('base64')
  const renewed = message({
    subscriptionNotification: {
      version: '1.0',
      notificationType: 2,
      purchaseToken: TOKEN,
    },
  })

  function receiving(
    payload: unknown,
    overrides: Partial<PlayNotificationDependencies> = {},
  ): PlayNotificationDependencies {
    return {
      verifySender: vi.fn().mockResolvedValue(undefined),
      client: clientOf(payload),
      update: vi.fn().mockResolvedValue('APPLIED'),
      ...overrides,
    }
  }

  it('asks Google for the present state instead of trusting the message', async () => {
    const deps = receiving(SUBSCRIPTION)
    await expect(
      handlePlayNotification('Bearer x', renewed, NOW, deps),
    ).resolves.toBe('APPLIED')
    expect(deps.update).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: new Date('2027-01-31T23:59:00Z') }),
    )
  })

  it('turns VIP off when the purchase is refunded', async () => {
    const deps = receiving({
      ...SUBSCRIPTION,
      subscriptionState: 'SUBSCRIPTION_STATE_EXPIRED',
      lineItems: [
        { ...SUBSCRIPTION.lineItems[0], expiryTime: '2026-12-31T23:59:59Z' },
      ],
    })
    await handlePlayNotification(
      'Bearer x',
      message({
        voidedPurchaseNotification: {
          purchaseToken: TOKEN,
          orderId: 'o',
          productType: 1,
        },
      }),
      NOW,
      deps,
    )
    expect(deps.update).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: new Date('2026-12-31T23:59:59Z') }),
    )
  })

  it('does not acknowledge a purchase nobody has claimed', async () => {
    const deps = receiving(SUBSCRIPTION, {
      update: vi.fn().mockResolvedValue('UNKNOWN'),
    })
    await expect(
      handlePlayNotification('Bearer x', renewed, NOW, deps),
    ).resolves.toBe('UNKNOWN')
    expect(deps.client.acknowledge).not.toHaveBeenCalled()
  })

  it('answers test messages, other apps and forgotten purchases without changes', async () => {
    const deps = receiving(null)
    const handle = (data: string) =>
      handlePlayNotification('Bearer x', data, NOW, deps)
    await expect(
      handle(message({ testNotification: { version: '1.0' } })),
    ).resolves.toBe('NOT_A_SUBSCRIPTION')
    await expect(handle(message({ packageName: 'com.other' }))).resolves.toBe(
      'OTHER_APP',
    )
    await expect(handle(renewed)).resolves.toBe('GONE')
    await expect(handle('not json')).rejects.toMatchObject({
      code: 'E_VALIDATION',
    })
    expect(deps.update).not.toHaveBeenCalled()
  })

  it('fails loudly when Google is down, so that Pub/Sub sends it again', async () => {
    const deps = receiving(null)
    vi.mocked(deps.client.read).mockRejectedValue(new AppError('E_INTERNAL'))
    await expect(
      handlePlayNotification('Bearer x', renewed, NOW, deps),
    ).rejects.toMatchObject({ code: 'E_INTERNAL' })
  })

  it('turns away anyone who cannot show who they are', async () => {
    const settings = { audience: 'a', senderEmail: 'push@ilog.test' }
    await expect(verifyPlaySender(null, settings)).rejects.toMatchObject({
      code: 'E_AUTH_REQUIRED',
    })
    await expect(verifyPlaySender('Bearer x', settings)).rejects.toMatchObject({
      code: 'E_AUTH_OAUTH_FAILED',
    })
  })
})

describe('recheckPlayMembership', () => {
  it('corrects a missed renewal, and rests after Google fails', async () => {
    const find = vi
      .fn()
      .mockResolvedValue({ userId: SESSION.userId, purchaseToken: TOKEN })
    const update = vi.fn().mockResolvedValue('APPLIED')
    const client = clientOf(SUBSCRIPTION)
    await recheckPlayMembership(SESSION.userId, NOW, { find, client, update })
    expect(update).toHaveBeenCalledOnce()

    vi.mocked(client.read).mockRejectedValue(new Error('down'))
    await recheckPlayMembership(SESSION.userId, NOW, { find, client, update })
    await recheckPlayMembership(SESSION.userId, NOW, { find, client, update })
    expect(client.read).toHaveBeenCalledTimes(2)
    expect(update).toHaveBeenCalledOnce()
  })
})
