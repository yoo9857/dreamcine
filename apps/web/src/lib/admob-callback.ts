import { createPublicKey, verify } from 'node:crypto'

import { AppError } from '@aidream/core'
import { z } from 'zod'

/**
 * AdMob 의 서버 측 확인(SSV) 알림 검증.
 * https://developers.google.com/admob/ios/ssv
 *
 * 서명은 `&signature=` 앞의 질의 문자열 전체에 걸려 있다. 순서를 바꾸거나 다시
 * 만들면 맞지 않으므로 받은 문자열을 그대로 쓴다.
 */
export interface AdCallback {
  readonly adUnit: string
  readonly transactionId: string
  /** 앱이 광고를 띄울 때 넣은 우리 회원 ID. 넣지 않았으면 `null`. */
  readonly userId: string | null
  readonly rewardedAt: Date
}

export interface AdVerifierKey {
  readonly keyId: number
  readonly pem: string
}

export interface AdCallbackDependencies {
  /** `refresh` 면 보관한 것을 쓰지 않고 새로 받는다. */
  readonly fetchKeys: (refresh: boolean) => Promise<readonly AdVerifierKey[]>
}

const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json'
const FETCH_TIMEOUT_MS = 5_000
const KEY_TTL_MS = 12 * 60 * 60 * 1000
/** Google 은 24시간보다 오래 보관하지 말라고 한다. */
const KEY_MAX_AGE_MS = 24 * 60 * 60 * 1000
/** 모르는 키가 올 때마다 새로 받으면 가짜 알림으로 요청을 유발할 수 있다. */
const REFRESH_INTERVAL_MS = 60 * 1000
/** 이보다 큰 값은 밀리초가 아니라 마이크로초다. 문서의 예시가 그렇게 적혀 있다. */
const MICROSECONDS_FROM = 1e14

const SIGNED_PART = /^(.+)&signature=([\w-]+={0,2})&key_id=(\d{1,15})$/u

const FieldsSchema = z.object({
  ad_unit: z.string().min(1).max(100),
  transaction_id: z.string().regex(/^[\w-]{1,100}$/u),
  timestamp: z.string().regex(/^\d{10,17}$/u),
  user_id: z.string().min(1).max(64).optional(),
})

function rejected(reason: string, cause?: unknown): AppError {
  return new AppError('E_VALIDATION', { reason: `ad-${reason}` }, cause)
}

export async function verifyAdCallback(
  rawQuery: string,
  dependencies: AdCallbackDependencies = { fetchKeys: fetchVerifierKeys },
): Promise<AdCallback> {
  const [, raw, signature, keyIdText] = SIGNED_PART.exec(rawQuery) ?? []
  if (raw === undefined || signature === undefined || keyIdText === undefined) {
    throw rejected('malformed')
  }
  const key = await findKey(Number(keyIdText), dependencies)
  const publicKey = createPublicKey(key.pem)
  // Google 의 예제는 퍼센트 인코딩을 푼 문자열로 검증한다. 문서의 "그대로" 와 다르게
  // 읽힐 수 있어, 푼 것과 받은 것 중 서명과 맞는 쪽을 내용으로 삼는다.
  const content = [decoded(raw), raw].find((candidate) =>
    verify(
      'sha256',
      Buffer.from(candidate, 'utf8'),
      publicKey,
      Buffer.from(signature, 'base64url'),
    ),
  )
  if (content === undefined) throw rejected('signature-invalid')
  return toCallback(content)
}

async function findKey(
  keyId: number,
  dependencies: AdCallbackDependencies,
): Promise<AdVerifierKey> {
  for (const refresh of [false, true]) {
    const keys = await dependencies.fetchKeys(refresh)
    const key = keys.find((candidate) => candidate.keyId === keyId)
    if (key !== undefined) return key
  }
  throw rejected('key-unknown')
}

function decoded(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch (error: unknown) {
    if (error instanceof URIError) return raw
    throw error
  }
}

/** 서명된 문자열에서만 값을 읽는다. 같은 이름이 두 번 나오면 믿지 않는다. */
function toCallback(content: string): AdCallback {
  const fields = new Map<string, string>()
  for (const pair of content.split('&')) {
    const split = pair.indexOf('=')
    if (split <= 0) throw rejected('malformed')
    const name = pair.slice(0, split)
    if (fields.has(name)) throw rejected('field-repeated')
    fields.set(name, pair.slice(split + 1))
  }
  const parsed = FieldsSchema.safeParse(Object.fromEntries(fields))
  if (!parsed.success) throw rejected('fields-invalid', parsed.error)

  const time = Number(parsed.data.timestamp)
  return {
    adUnit: parsed.data.ad_unit,
    transactionId: parsed.data.transaction_id,
    userId: parsed.data.user_id ?? null,
    rewardedAt: new Date(time >= MICROSECONDS_FROM ? time / 1000 : time),
  }
}

const KeysSchema = z.object({
  keys: z
    .array(z.object({ keyId: z.number().int(), pem: z.string().min(1) }))
    .min(1),
})

let cache: {
  readonly keys: readonly AdVerifierKey[]
  readonly at: number
} | null = null

async function fetchVerifierKeys(
  refresh: boolean,
): Promise<readonly AdVerifierKey[]> {
  const age = cache === null ? Infinity : Date.now() - cache.at
  if (cache !== null && age < (refresh ? REFRESH_INTERVAL_MS : KEY_TTL_MS)) {
    return cache.keys
  }
  try {
    const response = await fetch(KEYS_URL, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
    const { keys } = KeysSchema.parse(await response.json())
    cache = { keys, at: Date.now() }
    return keys
  } catch (error: unknown) {
    if (cache !== null && age < KEY_MAX_AGE_MS) return cache.keys
    // 광고사가 곧 다시 보낸다. 확인하지 못한 채 주거나 버리지 않는다.
    throw new AppError('E_INTERNAL', { reason: 'ad-keys-unavailable' }, error)
  }
}
