import { randomUUID } from 'node:crypto'

import {
  AppError,
  RESERVED_HANDLES,
  type AppleSignInInput,
  type GoogleSignInInput,
  type SocialProfileInput,
  type User,
} from '@aidream/core'
import {
  createAuthSession,
  createUser,
  findUserByAuthAccount,
  findUserByEmail,
  findUserByHandle,
  isEmailLeaving,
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
  GOOGLE_PROVIDER,
  googleIssuer,
  isGoogleAuthoritative,
} from '@/src/auth/google'
import {
  verifyIdentityToken,
  type IdentityIssuer,
  type VerifiedIdentity,
} from '@/src/auth/identity-token'
import { SESSION_MAX_AGE_SEC } from '@/src/auth/session'
import { getLogger } from '@/src/lib/logger'
import { mailTransportConfigured, sendWelcomeMail } from '@/src/lib/mail'

import { signupConsents, specifyConflict } from './signup'

export type SocialSignInResult =
  | {
      readonly status: 'SIGNED_IN'
      readonly sessionToken: string
      readonly expires: Date
    }
  /** 처음 온 사람이다. 약관 동의와 생년월일을 받아 다시 보내야 한다. */
  | { readonly status: 'PROFILE_REQUIRED'; readonly email: string }

export interface SocialSignInDependencies {
  readonly verify: (token: string, nonce: string) => Promise<VerifiedIdentity>
  readonly exchangeCode: (code: string) => Promise<string | null>
  readonly findByAccount: typeof findUserByAuthAccount
  readonly findByEmail: typeof findUserByEmail
  readonly isLeaving: typeof isEmailLeaving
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

/** 켜지 않은 기능은 없는 주소와 같다. */
function verifierFor(
  issuerOf: () => IdentityIssuer | null,
): SocialSignInDependencies['verify'] {
  return (token, nonce) => {
    const issuer = issuerOf()
    if (issuer === null) throw new AppError('E_NOT_FOUND')
    return verifyIdentityToken(token, nonce, issuer)
  }
}

const SHARED_DEPENDENCIES: Omit<
  SocialSignInDependencies,
  'verify' | 'exchangeCode'
> = {
  findByAccount: findUserByAuthAccount,
  findByEmail: findUserByEmail,
  isLeaving: isEmailLeaving,
  findByHandle: findUserByHandle,
  create: createUser,
  markVerified: setUserEmailVerified,
  link: linkAuthAccount,
  releaseSuspension: releaseExpiredSuspensions,
  createSession: createAuthSession,
  welcome: sendWelcome,
  now: () => new Date(),
}

const APPLE_DEPENDENCIES: SocialSignInDependencies = {
  ...SHARED_DEPENDENCIES,
  verify: verifierFor(appleIssuer),
  exchangeCode: exchangeAppleCode,
}

/** Google 의 신원 토큰만 받는다. 돌려주거나 끊을 토큰을 갖지 않는다. */
const GOOGLE_DEPENDENCIES: SocialSignInDependencies = {
  ...SHARED_DEPENDENCIES,
  verify: verifierFor(googleIssuer),
  exchangeCode: () => Promise.resolve(null),
}

/** iOS 앱의 "Apple로 로그인". */
export function signInWithApple(
  input: AppleSignInInput,
  dependencies: SocialSignInDependencies = APPLE_DEPENDENCIES,
): Promise<SocialSignInResult> {
  return signIn(APPLE_PROVIDER, input, dependencies)
}

/** 앱의 "Google로 계속하기". */
export function signInWithGoogle(
  input: GoogleSignInInput,
  dependencies: SocialSignInDependencies = GOOGLE_DEPENDENCIES,
): Promise<SocialSignInResult> {
  return signIn(GOOGLE_PROVIDER, input, dependencies)
}

type SocialProviderId = typeof APPLE_PROVIDER | typeof GOOGLE_PROVIDER

/**
 * 공급자가 확인해 준 신원으로 로그인하거나 가입한다.
 *
 * 1. 이미 연결된 계정이면 로그인한다.
 * 2. 같은 이메일의 **인증된** 계정이 있으면 연결하고 로그인한다. 인증하지 않은
 *    계정에는 연결하지 않는다 — 남의 이메일로 미리 만들어 둔 계정에 진짜 주인을
 *    들이는 꼴이 된다. Google 이 지금은 보증하지 않는 주소도 연결하지 않는다.
 * 3. 처음이면 약관 동의와 생년월일을 받은 뒤에만 계정을 만든다.
 */
async function signIn(
  provider: SocialProviderId,
  input: AppleSignInInput,
  dependencies: SocialSignInDependencies,
): Promise<SocialSignInResult> {
  const identity = await dependencies.verify(input.identityToken, input.nonce)

  const linked = await dependencies.findByAccount(provider, identity.subject)
  if (linked !== null) return openSession(linked, dependencies)

  if (identity.email === null || !identity.emailVerified) {
    throw new AppError('E_AUTH_OAUTH_FAILED', { reason: 'email-unverified' })
  }

  const sameEmail = await dependencies.findByEmail(identity.email)
  if (sameEmail !== null) {
    if (sameEmail.emailVerified === null) {
      throw new AppError('E_USER_EMAIL_TAKEN', { reason: 'unverified-owner' })
    }
    if (
      provider === GOOGLE_PROVIDER &&
      !isGoogleAuthoritative(identity.email, identity.hostedDomain)
    ) {
      throw new AppError('E_USER_EMAIL_TAKEN', { reason: 'password-required' })
    }
    await linkAccount(
      provider,
      sameEmail,
      identity,
      input.authorizationCode,
      dependencies,
    )
    return openSession(sameEmail, dependencies)
  }

  // 가입 정보를 다 적은 뒤에야 안 된다고 하지 않는다.
  if (await dependencies.isLeaving(identity.email)) {
    throw new AppError('E_USER_EMAIL_TAKEN', { reason: 'leaving' })
  }
  if (input.profile === undefined) {
    return { status: 'PROFILE_REQUIRED', email: identity.email }
  }

  const created = await createSocialUser(
    identity.email,
    input.profile,
    dependencies,
  )
  await linkAccount(
    provider,
    created,
    identity,
    input.authorizationCode,
    dependencies,
  )
  try {
    await dependencies.welcome(created)
  } catch (error: unknown) {
    getLogger().error(
      { err: error, userId: created.id, provider },
      'social welcome mail delivery failed',
    )
  }
  return openSession(created, dependencies)
}

async function createSocialUser(
  email: string,
  profile: SocialProfileInput,
  dependencies: SocialSignInDependencies,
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

async function linkAccount(
  provider: SocialProviderId,
  user: User,
  identity: VerifiedIdentity,
  code: string | undefined,
  dependencies: SocialSignInDependencies,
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
    provider,
    providerAccountId: identity.subject,
    refreshToken,
  })
}

async function openSession(
  user: User,
  dependencies: SocialSignInDependencies,
): Promise<SocialSignInResult> {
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
