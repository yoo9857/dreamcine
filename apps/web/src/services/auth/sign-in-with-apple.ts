import { randomUUID } from 'node:crypto'

import {
  AppError,
  RESERVED_HANDLES,
  type AppleSignInInput,
  type SocialProfileInput,
  type User,
} from '@aidream/core'
import {
  createAuthSession,
  createUser,
  findUserByAuthAccount,
  findUserByEmail,
  findUserByHandle,
  linkAuthAccount,
  releaseExpiredSuspensions,
  setUserEmailVerified,
} from '@aidream/db'

import {
  APPLE_PROVIDER,
  appleIssuer,
  exchangeAppleCode,
} from '@/src/auth/apple'
import {
  verifyIdentityToken,
  type VerifiedIdentity,
} from '@/src/auth/identity-token'
import { SESSION_MAX_AGE_SEC } from '@/src/auth/session'
import { getLogger } from '@/src/lib/logger'
import { mailTransportConfigured, sendWelcomeMail } from '@/src/lib/mail'

import { signupConsents, specifyConflict } from './signup'

export type AppleSignInResult =
  | {
      readonly status: 'SIGNED_IN'
      readonly sessionToken: string
      readonly expires: Date
    }
  /** 처음 온 사람이다. 약관 동의와 생년월일을 받아 다시 보내야 한다. */
  | { readonly status: 'PROFILE_REQUIRED'; readonly email: string }

export interface AppleSignInDependencies {
  readonly verify: (token: string, nonce: string) => Promise<VerifiedIdentity>
  readonly exchangeCode: (code: string) => Promise<string | null>
  readonly findByAccount: typeof findUserByAuthAccount
  readonly findByEmail: typeof findUserByEmail
  readonly findByHandle: typeof findUserByHandle
  readonly create: typeof createUser
  readonly markVerified: typeof setUserEmailVerified
  readonly link: typeof linkAuthAccount
  readonly releaseSuspension: typeof releaseExpiredSuspensions
  readonly createSession: typeof createAuthSession
  readonly welcome: (user: User) => Promise<void>
  readonly now: () => Date
}

async function sendWelcome(user: User): Promise<void> {
  if (!mailTransportConfigured()) return
  await sendWelcomeMail({
    to: user.email,
    handle: user.handle,
    locale: user.locale.startsWith('en') ? 'en' : 'ko',
  })
}

const PRODUCTION_DEPENDENCIES: AppleSignInDependencies = {
  verify: (token, nonce) => {
    const issuer = appleIssuer()
    // 켜지 않은 기능은 없는 주소와 같다.
    if (issuer === null) throw new AppError('E_NOT_FOUND')
    return verifyIdentityToken(token, nonce, issuer)
  },
  exchangeCode: exchangeAppleCode,
  findByAccount: findUserByAuthAccount,
  findByEmail: findUserByEmail,
  findByHandle: findUserByHandle,
  create: createUser,
  markVerified: setUserEmailVerified,
  link: linkAuthAccount,
  releaseSuspension: releaseExpiredSuspensions,
  createSession: createAuthSession,
  welcome: sendWelcome,
  now: () => new Date(),
}

/**
 * Apple 이 확인해 준 신원으로 로그인하거나 가입한다.
 *
 * 1. 이미 연결된 계정이면 로그인한다.
 * 2. 같은 이메일의 **인증된** 계정이 있으면 연결하고 로그인한다. 인증하지 않은
 *    계정에는 연결하지 않는다 — 남의 이메일로 미리 만들어 둔 계정에 진짜 주인을
 *    들이는 꼴이 된다.
 * 3. 처음이면 약관 동의와 생년월일을 받은 뒤에만 계정을 만든다.
 */
export async function signInWithApple(
  input: AppleSignInInput,
  dependencies: AppleSignInDependencies = PRODUCTION_DEPENDENCIES,
): Promise<AppleSignInResult> {
  const identity = await dependencies.verify(input.identityToken, input.nonce)

  const linked = await dependencies.findByAccount(
    APPLE_PROVIDER,
    identity.subject,
  )
  if (linked !== null) return openSession(linked, dependencies)

  if (identity.email === null || !identity.emailVerified) {
    throw new AppError('E_AUTH_OAUTH_FAILED', { reason: 'email-unverified' })
  }

  const sameEmail = await dependencies.findByEmail(identity.email)
  if (sameEmail !== null) {
    if (sameEmail.emailVerified === null) {
      throw new AppError('E_USER_EMAIL_TAKEN', { reason: 'unverified-owner' })
    }
    await linkApple(sameEmail, identity, input.authorizationCode, dependencies)
    return openSession(sameEmail, dependencies)
  }

  if (input.profile === undefined) {
    return { status: 'PROFILE_REQUIRED', email: identity.email }
  }

  const created = await createAppleUser(
    identity.email,
    input.profile,
    dependencies,
  )
  await linkApple(created, identity, input.authorizationCode, dependencies)
  try {
    await dependencies.welcome(created)
  } catch (error: unknown) {
    getLogger().error(
      { err: error, userId: created.id },
      'apple welcome mail delivery failed',
    )
  }
  return openSession(created, dependencies)
}

async function createAppleUser(
  email: string,
  profile: SocialProfileInput,
  dependencies: AppleSignInDependencies,
): Promise<User> {
  const reserved: readonly string[] = RESERVED_HANDLES
  if (reserved.includes(profile.handle)) {
    throw new AppError('E_USER_HANDLE_TAKEN', { reason: 'reserved' })
  }
  if ((await dependencies.findByHandle(profile.handle)) !== null) {
    throw new AppError('E_USER_HANDLE_TAKEN')
  }
  try {
    const user = await dependencies.create({
      handle: profile.handle,
      email,
      displayName: profile.displayName,
      birthDate: new Date(`${profile.birthDate}T00:00:00.000Z`),
      gender: profile.gender ?? null,
      signupPurpose: profile.signupPurpose ?? null,
      country: profile.country ?? null,
      consents: signupConsents(profile),
    })
    return await dependencies.markVerified(user.id, dependencies.now())
  } catch (error: unknown) {
    throw specifyConflict(error)
  }
}

async function linkApple(
  user: User,
  identity: VerifiedIdentity,
  code: string | undefined,
  dependencies: AppleSignInDependencies,
): Promise<void> {
  let refreshToken: string | null = null
  if (code !== undefined) {
    try {
      refreshToken = await dependencies.exchangeCode(code)
    } catch (error: unknown) {
      // 탈퇴 때 연결을 끊는 데만 쓰는 값이다. 못 받아도 로그인은 막지 않는다.
      getLogger().error(
        { err: error, userId: user.id },
        'apple authorization code exchange failed',
      )
    }
  }
  await dependencies.link({
    userId: user.id,
    type: 'oidc',
    provider: APPLE_PROVIDER,
    providerAccountId: identity.subject,
    refreshToken,
  })
}

async function openSession(
  user: User,
  dependencies: AppleSignInDependencies,
): Promise<AppleSignInResult> {
  const now = dependencies.now()
  if (user.status === 'SUSPENDED') {
    if (user.suspendedUntil === null || user.suspendedUntil > now) {
      throw new AppError('E_AUTH_ACCOUNT_SUSPENDED')
    }
    await dependencies.releaseSuspension(now, user.id)
  }
  const sessionToken = randomUUID()
  const expires = new Date(now.getTime() + SESSION_MAX_AGE_SEC * 1000)
  await dependencies.createSession({ sessionToken, userId: user.id, expires })
  return { status: 'SIGNED_IN', sessionToken, expires }
}
