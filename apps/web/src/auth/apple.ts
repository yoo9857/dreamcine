import { createPrivateKey, sign } from 'node:crypto'

import { AppError } from '@aidream/core'
import { z } from 'zod'

import type { IdentityIssuer } from './identity-token'

export const APPLE_PROVIDER = 'apple'
const APPLE_ISSUER = 'https://appleid.apple.com'
const FETCH_TIMEOUT_MS = 5_000
const CLIENT_SECRET_TTL_SEC = 5 * 60

function env(name: string): string | null {
  const value = process.env[name]?.trim()
  return value === undefined || value === '' ? null : value
}

/** `null` 이면 이 서버에서는 Apple 로그인을 켜지 않았다. */
export function appleIssuer(): IdentityIssuer | null {
  const audience = env('APPLE_SIGN_IN_CLIENT_ID')
  return audience === null
    ? null
    : {
        issuers: [APPLE_ISSUER],
        audiences: [audience],
        keysUrl: `${APPLE_ISSUER}/auth/keys`,
      }
}

interface AppleKey {
  readonly clientId: string
  readonly teamId: string
  readonly keyId: string
  readonly privateKey: string
}

function appleKey(): AppleKey | null {
  const clientId = env('APPLE_SIGN_IN_CLIENT_ID')
  const teamId = env('APPLE_TEAM_ID')
  const keyId = env('APPLE_SIGN_IN_KEY_ID')
  const privateKey = env('APPLE_SIGN_IN_PRIVATE_KEY')
  if (
    clientId === null ||
    teamId === null ||
    keyId === null ||
    privateKey === null
  ) {
    return null
  }
  return {
    clientId,
    teamId,
    keyId,
    privateKey: privateKey.replaceAll('\\n', '\n'),
  }
}

/** Apple 서버에 우리가 누구인지 밝히는 짧은 수명의 서명. */
export function appleClientSecret(key: AppleKey, now: Date): string {
  const issuedAt = Math.floor(now.getTime() / 1000)
  const encode = (value: unknown): string =>
    Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsigned = `${encode({ alg: 'ES256', kid: key.keyId })}.${encode({
    iss: key.teamId,
    iat: issuedAt,
    exp: issuedAt + CLIENT_SECRET_TTL_SEC,
    aud: APPLE_ISSUER,
    sub: key.clientId,
  })}`
  const signature = sign('sha256', Buffer.from(unsigned), {
    key: createPrivateKey(key.privateKey),
    dsaEncoding: 'ieee-p1363',
  })
  return `${unsigned}.${signature.toString('base64url')}`
}

async function callApple(
  path: string,
  key: AppleKey,
  fields: Record<string, string>,
): Promise<Response> {
  const response = await fetch(`${APPLE_ISSUER}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: key.clientId,
      client_secret: appleClientSecret(key, new Date()),
      ...fields,
    }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (!response.ok) {
    throw new AppError('E_AUTH_OAUTH_FAILED', {
      reason: 'apple-rejected',
      status: response.status,
    })
  }
  return response
}

const TokenResponseSchema = z.object({ refresh_token: z.string().min(1) })

/**
 * 로그인할 때 받은 일회용 코드를 나중에 연결을 끊을 때 쓸 토큰으로 바꾼다.
 * 키를 등록하지 않은 환경에서는 `null` 이다.
 */
export async function exchangeAppleCode(code: string): Promise<string | null> {
  const key = appleKey()
  if (key === null) return null
  const response = await callApple('/auth/token', key, {
    grant_type: 'authorization_code',
    code,
  })
  return TokenResponseSchema.parse(await response.json()).refresh_token
}

/** 탈퇴한 사람의 Apple 연결을 끊는다. App Store 심사 지침 5.1.1(v) 의 요구다. */
export async function revokeAppleToken(refreshToken: string): Promise<void> {
  const key = appleKey()
  if (key === null) {
    throw new AppError('E_INTERNAL', { reason: 'apple-key-missing' })
  }
  await callApple('/auth/revoke', key, {
    token: refreshToken,
    token_type_hint: 'refresh_token',
  })
}
