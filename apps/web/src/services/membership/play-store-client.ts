import { createPrivateKey, sign } from 'node:crypto'

import { AppError } from '@aidream/core'
import { z } from 'zod'

import type { PlayStoreSettings } from './play-store-settings'

/**
 * Google Play Developer API 에 묻는 얇은 창구. 서비스 계정으로 한 시간짜리 표를 받아
 * 함께 쓴다. 표와 비밀키는 로그와 오류에 싣지 않는다.
 */
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3'
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher'
const FETCH_TIMEOUT_MS = 6_000
const ASSERTION_TTL_SEC = 60 * 60
/** 만료 직전의 표로 요청하다 거절당하지 않게 조금 일찍 새로 받는다. */
const EARLY_MS = 5 * 60 * 1000

export interface PlayStoreClient {
  /** 구독의 지금 상태. Google 이 모르는 토큰이면 `null`. */
  readonly read: (
    settings: PlayStoreSettings,
    purchaseToken: string,
  ) => Promise<unknown>
  /** 받았다고 알린다. 3일 안에 알리지 않으면 Google 이 환불한다. */
  readonly acknowledge: (
    settings: PlayStoreSettings,
    productId: string,
    purchaseToken: string,
  ) => Promise<void>
}

const TokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
})

let ticket:
  | {
      readonly value: string
      readonly until: number
      readonly account: string
    }
  | undefined

function unavailable(reason: string, cause?: unknown): AppError {
  return new AppError('E_INTERNAL', { reason: `play-${reason}` }, cause)
}

/** 서비스 계정임을 밝히는 서명. */
export function serviceAssertion(
  settings: PlayStoreSettings,
  now: Date,
): string {
  const issuedAt = Math.floor(now.getTime() / 1000)
  const encode = (value: unknown): string =>
    Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: settings.accountEmail,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: issuedAt,
    exp: issuedAt + ASSERTION_TTL_SEC,
  })}`
  const signature = sign(
    'RSA-SHA256',
    Buffer.from(unsigned),
    createPrivateKey(settings.privateKey),
  )
  return `${unsigned}.${signature.toString('base64url')}`
}

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
  } catch (error: unknown) {
    throw unavailable('unreachable', error)
  }
}

async function accessToken(settings: PlayStoreSettings): Promise<string> {
  const now = new Date()
  if (
    ticket !== undefined &&
    ticket.account === settings.accountEmail &&
    ticket.until > now.getTime()
  ) {
    return ticket.value
  }
  const response = await send(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: serviceAssertion(settings, now),
    }),
  })
  if (!response.ok) throw unavailable(`login-${String(response.status)}`)
  const issued = TokenSchema.parse(await response.json())
  ticket = {
    value: issued.access_token,
    until: now.getTime() + issued.expires_in * 1000 - EARLY_MS,
    account: settings.accountEmail,
  }
  return issued.access_token
}

async function call(
  settings: PlayStoreSettings,
  path: string,
  method: 'GET' | 'POST',
): Promise<Response> {
  const response = await send(
    `${API}/applications/${encodeURIComponent(settings.packageName)}/purchases/${path}`,
    {
      method,
      headers: {
        authorization: `Bearer ${await accessToken(settings)}`,
        'content-type': 'application/json',
      },
      ...(method === 'POST' ? { body: '{}' } : {}),
    },
  )
  // 권한을 바꾼 직후처럼 표가 낡았으면 다음 요청이 새로 받게 한다.
  if (response.status === 401) ticket = undefined
  return response
}

/** 없는 토큰과 오래전에 끝난 토큰. 다시 물어도 답은 같다. */
const GONE: ReadonlySet<number> = new Set([400, 404, 410])

export const playStoreClient: PlayStoreClient = {
  read: async (settings, purchaseToken) => {
    const response = await call(
      settings,
      `subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`,
      'GET',
    )
    if (GONE.has(response.status)) return null
    if (!response.ok) throw unavailable(`read-${String(response.status)}`)
    return (await response.json()) as unknown
  },
  acknowledge: async (settings, productId, purchaseToken) => {
    const response = await call(
      settings,
      `subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`,
      'POST',
    )
    if (!response.ok) {
      throw unavailable(`acknowledge-${String(response.status)}`)
    }
  },
}
