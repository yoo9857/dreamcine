import type { IdentityIssuer } from './identity-token'

export const GOOGLE_PROVIDER = 'google'

/** Google 이 신원과 서비스 토큰에 서명하는 곳. */
export const GOOGLE_TOKEN = {
  issuers: ['https://accounts.google.com', 'accounts.google.com'],
  keysUrl: 'https://www.googleapis.com/oauth2/v3/certs',
} as const

function env(name: string): string | null {
  const value = process.env[name]?.trim()
  return value === undefined || value === '' ? null : value
}

/** 안드로이드 앱이 토큰을 달라고 할 때 적는 값. 비밀이 아니다. `null` 이면 켜지 않았다. */
export function googleClientId(): string | null {
  return env('AUTH_GOOGLE_ID')
}

/** 아이폰 앱은 자기 클라이언트 ID 로 토큰을 받는다. */
export function googleIosClientId(): string | null {
  return env('GOOGLE_SIGN_IN_IOS_CLIENT_ID')
}

export function googleIssuer(): IdentityIssuer | null {
  const audiences = [googleClientId(), googleIosClientId()].filter(
    (value) => value !== null,
  )
  return audiences.length === 0 ? null : { ...GOOGLE_TOKEN, audiences }
}

/**
 * Google 이 지금도 이 주소의 주인을 보증하는가. Gmail 과 회사 계정이 아니면 예전에
 * 한 번 확인했을 뿐이라, 그사이 주소의 주인이 바뀌었을 수 있다.
 * https://developers.google.com/identity/sign-in/web/backend-auth
 */
export function isGoogleAuthoritative(
  email: string,
  hostedDomain: string | null,
): boolean {
  return hostedDomain !== null || email.endsWith('@gmail.com')
}
