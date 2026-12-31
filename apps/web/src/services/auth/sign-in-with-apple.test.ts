import { AppError, type AppleSignInInput, type User } from '@aidream/core'
import { describe, expect, it, vi } from 'vitest'

import { userFixture } from '@/src/test-support/entity-fixtures'
import {
  signInWithApple,
  type AppleSignInDependencies,
} from './sign-in-with-apple.js'

const NOW = new Date('2026-12-31T00:00:00.000Z')
const USER: User = {
  ...userFixture(),
  id: 'user_1',
  handle: 'viewer',
  email: 'viewer@ilog.test',
  status: 'ACTIVE',
  emailVerified: new Date('2026-01-01T00:00:00.000Z'),
}
const PROFILE: NonNullable<AppleSignInInput['profile']> = {
  handle: 'viewer',
  displayName: '관객',
  birthDate: '2000-03-01',
  gender: 'PREFER_NOT_TO_SAY',
  signupPurpose: 'VIEWER',
  country: 'KR',
  acceptTerms: true,
  marketingConsent: false,
}
const INPUT: AppleSignInInput = {
  identityToken: 'token',
  nonce: 'a-random-nonce-value',
  authorizationCode: 'code',
}

function dependencies(
  overrides: Partial<AppleSignInDependencies> = {},
): AppleSignInDependencies {
  return {
    verify: vi.fn().mockResolvedValue({
      subject: 'apple-1',
      email: USER.email,
      emailVerified: true,
    }),
    exchangeCode: vi.fn().mockResolvedValue('refresh-1'),
    findByAccount: vi.fn().mockResolvedValue(null),
    findByEmail: vi.fn().mockResolvedValue(null),
    findByHandle: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue({ ...USER, emailVerified: null }),
    markVerified: vi.fn().mockResolvedValue(USER),
    link: vi.fn().mockResolvedValue({}),
    releaseSuspension: vi.fn().mockResolvedValue([]),
    createSession: vi.fn().mockResolvedValue({}),
    welcome: vi.fn().mockResolvedValue(undefined),
    now: () => NOW,
    ...overrides,
  }
}

describe('signInWithApple', () => {
  it('signs a linked member in without touching the account', async () => {
    const deps = dependencies({
      findByAccount: vi.fn().mockResolvedValue(USER),
    })
    await expect(signInWithApple(INPUT, deps)).resolves.toMatchObject({
      status: 'SIGNED_IN',
    })
    expect(deps.link).not.toHaveBeenCalled()
    expect(deps.create).not.toHaveBeenCalled()
  })

  it('asks a newcomer for consent before creating anything', async () => {
    const deps = dependencies()
    await expect(signInWithApple(INPUT, deps)).resolves.toEqual({
      status: 'PROFILE_REQUIRED',
      email: USER.email,
    })
    expect(deps.create).not.toHaveBeenCalled()
    expect(deps.createSession).not.toHaveBeenCalled()
  })

  it('creates a verified member with recorded consent', async () => {
    const deps = dependencies()
    await expect(
      signInWithApple({ ...INPUT, profile: PROFILE }, deps),
    ).resolves.toMatchObject({ status: 'SIGNED_IN' })
    expect(deps.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: USER.email,
        birthDate: new Date('2000-03-01T00:00:00.000Z'),
        consents: expect.arrayContaining([
          expect.objectContaining({ kind: 'TOS', granted: true }),
          expect.objectContaining({ kind: 'MARKETING', granted: false }),
        ]) as unknown,
      }),
    )
    expect(deps.markVerified).toHaveBeenCalledWith(USER.id, NOW)
    expect(deps.link).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'apple',
        providerAccountId: 'apple-1',
        refreshToken: 'refresh-1',
      }),
    )
  })

  it('links a verified account that owns the same email', async () => {
    const deps = dependencies({ findByEmail: vi.fn().mockResolvedValue(USER) })
    await expect(signInWithApple(INPUT, deps)).resolves.toMatchObject({
      status: 'SIGNED_IN',
    })
    expect(deps.link).toHaveBeenCalledOnce()
    expect(deps.create).not.toHaveBeenCalled()
  })

  it('never links an account whose email was not verified', async () => {
    const deps = dependencies({
      findByEmail: vi.fn().mockResolvedValue({ ...USER, emailVerified: null }),
    })
    await expect(signInWithApple(INPUT, deps)).rejects.toMatchObject({
      code: 'E_USER_EMAIL_TAKEN',
    })
    expect(deps.link).not.toHaveBeenCalled()
  })

  it('refuses an identity without a verified email', async () => {
    const deps = dependencies({
      verify: vi.fn().mockResolvedValue({
        subject: 'apple-1',
        email: null,
        emailVerified: false,
      }),
    })
    await expect(signInWithApple(INPUT, deps)).rejects.toMatchObject({
      code: 'E_AUTH_OAUTH_FAILED',
    })
  })

  it('keeps suspended members out until the suspension ends', async () => {
    const suspended = { ...USER, status: 'SUSPENDED' as const }
    const active = dependencies({
      findByAccount: vi.fn().mockResolvedValue({
        ...suspended,
        suspendedUntil: new Date('2027-01-05T00:00:00.000Z'),
      }),
    })
    await expect(signInWithApple(INPUT, active)).rejects.toMatchObject({
      code: 'E_AUTH_ACCOUNT_SUSPENDED',
    })
    expect(active.createSession).not.toHaveBeenCalled()

    const ended = dependencies({
      findByAccount: vi.fn().mockResolvedValue({
        ...suspended,
        suspendedUntil: new Date('2026-12-30T00:00:00.000Z'),
      }),
    })
    await expect(signInWithApple(INPUT, ended)).resolves.toMatchObject({
      status: 'SIGNED_IN',
    })
    expect(ended.releaseSuspension).toHaveBeenCalledWith(NOW, USER.id)
  })

  it('rejects reserved and taken handles', async () => {
    await expect(
      signInWithApple(
        { ...INPUT, profile: { ...PROFILE, handle: 'admin' } },
        dependencies(),
      ),
    ).rejects.toMatchObject({ code: 'E_USER_HANDLE_TAKEN' })
    await expect(
      signInWithApple(
        { ...INPUT, profile: PROFILE },
        dependencies({ findByHandle: vi.fn().mockResolvedValue(USER) }),
      ),
    ).rejects.toMatchObject({ code: 'E_USER_HANDLE_TAKEN' })
  })

  it('still signs in when the code exchange or welcome mail fails', async () => {
    const deps = dependencies({
      exchangeCode: vi
        .fn()
        .mockRejectedValue(new AppError('E_AUTH_OAUTH_FAILED')),
      welcome: vi.fn().mockRejectedValue(new Error('smtp down')),
    })
    await expect(
      signInWithApple({ ...INPUT, profile: PROFILE }, deps),
    ).resolves.toMatchObject({ status: 'SIGNED_IN' })
    expect(deps.link).toHaveBeenCalledWith(
      expect.objectContaining({ refreshToken: null }),
    )
  })
})
