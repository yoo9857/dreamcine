import {
  createHash,
  createPublicKey,
  timingSafeEqual,
  verify,
  type JsonWebKey,
} from 'node:crypto'

import { AppError } from '@aidream/core'
import { z } from 'zod'

/** 공급자마다 다른 것은 이 셋뿐이다. */
export interface IdentityIssuer {
  readonly issuers: readonly string[]
  /** 이 가운데 하나를 위해 발급된 토큰만 받는다. 앱마다 클라이언트 ID 가 다르다. */
  readonly audiences: readonly string[]
  readonly keysUrl: string
}

export interface VerifiedIdentity {
  readonly subject: string
  readonly email: string | null
  readonly emailVerified: boolean
  /** 회사나 학교 계정의 도메인. Google 만 준다. */
  readonly hostedDomain: string | null
}

export interface IdentityTokenDependencies {
  readonly fetchKeys: (url: string) => Promise<readonly SigningKey[]>
  readonly now: () => Date
}

export type SigningKey = JsonWebKey & { readonly kid?: string }

/** 기기의 시계가 조금 어긋난 것까지는 받아 준다. */
const CLOCK_SKEW_SEC = 60
/**
 * 가입 정보를 적는 시간을 포함해 이만큼 지난 토큰은 받지 않는다. 공급자의 만료는
 * 하루까지도 길어서, 새어나간 토큰이 오래 쓰이지 않게 우리가 더 짧게 끊는다.
 */
const MAX_AGE_SEC = 15 * 60
const SERVICE_MAX_AGE_SEC = 60 * 60

const HeaderSchema = z.object({
  alg: z.literal('RS256'),
  kid: z.string().min(1),
})

/** Apple 은 참·거짓을 문자열로 보내기도 한다. */
const LooseBooleanSchema = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => value === true || value === 'true')

const ClaimsSchema = z.object({
  iss: z.string(),
  aud: z.string(),
  sub: z.string().min(1).max(255),
  exp: z.number(),
  iat: z.number(),
  nonce: z.string().optional(),
  hd: z.string().min(1).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  email_verified: LooseBooleanSchema.optional(),
})

function rejected(reason: string): AppError {
  return new AppError('E_AUTH_OAUTH_FAILED', { reason })
}

function decodeJson(part: string): unknown {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
  } catch (error: unknown) {
    throw new AppError(
      'E_AUTH_OAUTH_FAILED',
      { reason: 'token-malformed' },
      error,
    )
  }
}

function sameText(left: string, right: string): boolean {
  const [a, b] = [Buffer.from(left), Buffer.from(right)]
  return a.length === b.length && timingSafeEqual(a, b)
}

export function hashNonce(nonce: string): string {
  return createHash('sha256').update(nonce).digest('hex')
}

const PRODUCTION_DEPENDENCIES: IdentityTokenDependencies = {
  fetchKeys: (url) => fetchSigningKeys(url),
  now: () => new Date(),
}

/**
 * 공급자가 서명한 신원 토큰을 검증한다. 서명, 발급자, 대상 앱, 시간, nonce 가
 * 모두 맞아야 하고, 하나라도 어긋나면 이유를 응답에 드러내지 않고 거절한다.
 */
export async function verifyIdentityToken(
  token: string,
  nonce: string,
  issuer: IdentityIssuer,
  dependencies: IdentityTokenDependencies = PRODUCTION_DEPENDENCIES,
): Promise<VerifiedIdentity> {
  const claims = await verifyClaims(token, issuer, MAX_AGE_SEC, dependencies)
  if (claims.nonce === undefined) throw rejected('claims-invalid')
  if (!sameText(claims.nonce, hashNonce(nonce))) {
    throw rejected('nonce-mismatch')
  }
  return identityOf(claims)
}

/**
 * 사람이 아니라 서비스가 보낸 요청의 토큰을 검증한다. 미리 주고받은 nonce 가 없는
 * 대신, 부르는 쪽이 `email` 로 보낸 서비스를 가려야 한다. 한 시간까지 다시 쓰인다.
 */
export async function verifyServiceToken(
  token: string,
  issuer: IdentityIssuer,
  dependencies: IdentityTokenDependencies = PRODUCTION_DEPENDENCIES,
): Promise<VerifiedIdentity> {
  return identityOf(
    await verifyClaims(token, issuer, SERVICE_MAX_AGE_SEC, dependencies),
  )
}

type Claims = z.infer<typeof ClaimsSchema>

function identityOf(claims: Claims): VerifiedIdentity {
  return {
    subject: claims.sub,
    email: claims.email ?? null,
    emailVerified: claims.email_verified ?? false,
    hostedDomain: claims.hd ?? null,
  }
}

async function verifyClaims(
  token: string,
  issuer: IdentityIssuer,
  maxAgeSec: number,
  dependencies: IdentityTokenDependencies,
): Promise<Claims> {
  const [head, payload, signature, ...rest] = token.split('.')
  if (
    head === undefined ||
    payload === undefined ||
    signature === undefined ||
    rest.length > 0
  ) {
    throw rejected('token-malformed')
  }

  const header = HeaderSchema.safeParse(decodeJson(head))
  if (!header.success) throw rejected('header-unsupported')

  const keys = await dependencies.fetchKeys(issuer.keysUrl)
  const key = keys.find((candidate) => candidate.kid === header.data.kid)
  if (key === undefined) throw rejected('key-unknown')

  const isSigned = verify(
    'RSA-SHA256',
    Buffer.from(`${head}.${payload}`),
    createPublicKey({ key, format: 'jwk' }),
    Buffer.from(signature, 'base64url'),
  )
  if (!isSigned) throw rejected('signature-invalid')

  const parsed = ClaimsSchema.safeParse(decodeJson(payload))
  if (!parsed.success) throw rejected('claims-invalid')
  const claims = parsed.data

  const nowSec = Math.floor(dependencies.now().getTime() / 1000)
  if (!issuer.issuers.includes(claims.iss)) throw rejected('issuer-mismatch')
  if (!issuer.audiences.includes(claims.aud)) {
    throw rejected('audience-mismatch')
  }
  if (
    claims.exp <= nowSec - CLOCK_SKEW_SEC ||
    claims.iat > nowSec + CLOCK_SKEW_SEC ||
    nowSec - claims.iat > maxAgeSec
  ) {
    throw rejected('token-expired')
  }
  return claims
}

const KEY_TTL_MS = 6 * 60 * 60 * 1000
const FETCH_TIMEOUT_MS = 5_000
const keyCache = new Map<
  string,
  { readonly keys: readonly SigningKey[]; readonly at: number }
>()

const KeySetSchema = z.object({
  keys: z.array(z.object({ kid: z.string(), kty: z.string() }).passthrough()),
})

/** 공급자의 공개키. 로그인마다 받으면 공급자 장애가 곧 우리 장애가 된다. */
async function fetchSigningKeys(url: string): Promise<readonly SigningKey[]> {
  const cached = keyCache.get(url)
  if (cached !== undefined && Date.now() - cached.at < KEY_TTL_MS) {
    return cached.keys
  }
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
    const { keys } = KeySetSchema.parse(await response.json())
    keyCache.set(url, { keys, at: Date.now() })
    return keys
  } catch (error: unknown) {
    // 갱신에 실패했어도 전에 받은 키가 있으면 그것으로 검증한다.
    if (cached !== undefined) return cached.keys
    throw new AppError(
      'E_AUTH_OAUTH_FAILED',
      { reason: 'keys-unavailable' },
      error,
    )
  }
}
