/**
 * 웹의 "Google로 계속하기". Google 의 화면으로 갔다가 `/login/google` 로 돌아온다.
 *
 * 신원 토큰만 받는 방식이라 외부 스크립트도 비밀 값도 필요 없다. 토큰은 주소의
 * `#` 뒤로 오므로 서버와 기록에 남지 않는다. 토큰이 진짜인지는 서버가 확인한다.
 * https://developers.google.com/identity/openid-connect/openid-connect
 */
const STARTED_KEY = 'dreamfixo:google-sign-in'
export const GOOGLE_RETURN_PATH = '/login/google'

type Locale = 'ko' | 'en'

interface Started {
  /** 토큰 안에는 이 값의 SHA-256 만 들어간다. 토큰을 가로채도 원문을 모른다. */
  readonly nonce: string
  /** 우리가 시작한 로그인의 답인지 확인한다. */
  readonly state: string
  readonly locale: Locale
  readonly next?: string
}

export type GoogleReply =
  | {
      readonly status: 'ok'
      readonly identityToken: string
      readonly nonce: string
      readonly locale: Locale
      readonly next?: string
    }
  | { readonly status: 'cancelled' | 'broken'; readonly locale: Locale }

function hex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function randomText(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)))
}

/** 로그인을 시작하고, 사람이 계정을 고를 Google 의 주소를 준다. */
export async function startGoogleSignIn(
  clientId: string,
  options: { readonly locale: Locale; readonly next?: string },
): Promise<string> {
  const started: Started = {
    nonce: randomText(),
    state: randomText(),
    ...options,
  }
  window.sessionStorage.setItem(STARTED_KEY, JSON.stringify(started))
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(started.nonce),
  )
  const page = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  page.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${window.location.origin}${GOOGLE_RETURN_PATH}`,
    response_type: 'id_token',
    scope: 'openid email',
    nonce: hex(new Uint8Array(digest)),
    state: started.state,
    prompt: 'select_account',
    hl: options.locale,
  }).toString()
  return page.href
}

function readStarted(): Started | null {
  const saved = window.sessionStorage.getItem(STARTED_KEY)
  window.sessionStorage.removeItem(STARTED_KEY)
  if (saved === null) return null
  try {
    return JSON.parse(saved) as Started
  } catch {
    return null
  }
}

/** 돌아온 주소의 `#` 뒤를 읽는다. 한 번 읽은 답은 다시 쓸 수 없다. */
export function readGoogleReply(fragment: string): GoogleReply {
  const started = readStarted()
  const reply = new URLSearchParams(fragment.replace(/^#/u, ''))
  const locale = started?.locale ?? 'ko'
  if (started === null || reply.get('state') !== started.state) {
    return { status: 'broken', locale }
  }
  if (reply.get('error') === 'access_denied') {
    return { status: 'cancelled', locale }
  }
  const identityToken = reply.get('id_token')
  if (identityToken === null) return { status: 'broken', locale }
  return {
    status: 'ok',
    identityToken,
    nonce: started.nonce,
    locale,
    ...(started.next === undefined ? {} : { next: started.next }),
  }
}
