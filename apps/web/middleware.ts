import { cdnOrigin, objectStorageOrigin } from '@aidream/storage/cdn'
import { NextResponse, type NextRequest } from 'next/server'

import { SESSION_COOKIE_NAMES } from '@/src/auth/types'
import { getPlanVariantByRoute } from '@/src/config/plan-markets'
import { isNonIndexablePath } from '@/src/lib/seo/indexing'

/**
 * 08_UIUX_SPEC.md §1 에서 인증이 필요한 최상위 경로.
 * 이 목록은 **UX 용 리다이렉트 기준**일 뿐이며 보안 경계가 아니다.
 */
const PROTECTED_PREFIXES = [
  '/account',
  '/browse',
  '/studio',
  '/admin',
  '/notifications',
  '/following',
  '/upload',
] as const

function createNonce(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return btoa(String.fromCharCode(...bytes))
}

/**
 * 07_AUTH_SECURITY.md §6 의 CSP 를 그대로 만든다.
 * `script-src` 에 `unsafe-inline`/`unsafe-eval` 을 넣지 않는다 — hls.js 는
 * 그것을 필요로 하지 않는다. `media-src` 에서 CDN 을 빼면 영상이 재생되지 않는다.
 */
export function contentSecurityPolicy(nonce: string): string {
  /*
    CDN 출처는 `packages/storage` 의 단일 지점에서 가져온다. 여기서 env 를
    직접 읽으면 도메인을 갈아탈 때 고칠 곳이 둘이 된다. (06_MEDIA_PIPELINE §5)

    경로 없는 **출처**를 쓴다 — CSP 소스에 경로를 넣으면 접두사 규칙에 걸려
    세그먼트 요청이 조용히 막히는 경우가 생긴다.
  */
  const cdn = cdnOrigin()
  const storage = objectStorageOrigin()
  // THREAD(Higgsfield × Dreamfixo) 임베드. 세그먼트는 cdn, 포스터는 CloudFront.
  // Safari 는 m3u8 을 media 로 직접 열고, 그 외는 hls.js 가 connect 로 받는다.
  const higgsfieldHls = 'https://cdn.higgsfield.ai'
  const higgsfieldImage = 'https://d2ol7oe51mr4n9.cloudfront.net'
  // Next 개발 번들의 소스맵/HMR 런타임만 eval을 사용한다. 운영 정책은 기존처럼
  // nonce 기반으로 유지해 `unsafe-eval`을 절대 포함하지 않는다.
  const scriptSource =
    process.env.NODE_ENV === 'development'
      ? `script-src 'self' 'nonce-${nonce}' 'unsafe-eval'`
      : `script-src 'self' 'nonce-${nonce}'`
  const withSources = (
    base: string,
    sources: readonly (string | null)[],
  ): string => {
    const additions = [...new Set(sources)].filter(
      (source): source is string => source !== null,
    )
    return additions.length === 0 ? base : `${base} ${additions.join(' ')}`
  }
  return [
    "default-src 'self'",
    scriptSource,
    "style-src 'self' 'unsafe-inline'",
    withSources("img-src 'self' data: blob:", [
      cdn,
      higgsfieldImage,
      higgsfieldHls,
    ]),
    withSources("media-src 'self' blob:", [cdn, higgsfieldHls]),
    withSources("connect-src 'self'", [
      cdn,
      storage,
      higgsfieldHls,
      'https://basemaps.cartocdn.com',
      'https://tiles.basemaps.cartocdn.com',
      'https://*.basemaps.cartocdn.com',
    ]),
    "worker-src 'self'",
    "font-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

function applySecurityHeaders(headers: Headers, csp: string): void {
  headers.set('content-security-policy', csp)
  headers.set(
    'strict-transport-security',
    'max-age=63072000; includeSubDomains; preload',
  )
  headers.set('x-content-type-options', 'nosniff')
  headers.set('x-frame-options', 'DENY')
  headers.set('referrer-policy', 'strict-origin-when-cross-origin')
  headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()')
  headers.set('cross-origin-opener-policy', 'same-origin')
}

function needsAuth(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

/**
 * 1층 방어. 미인증 사용자를 로그인으로 보내고 CSP nonce·보안 헤더를 붙인다.
 *
 * **보안의 근거로 삼지 않는다** — 여기서는 쿠키 존재만 보고, 실제 세션 검증은
 * 하지 않는다(Edge 런타임에서 DB 를 볼 수 없다). 진짜 경계는 3층인
 * `withRoute` + `can()` 이다. (07_AUTH_SECURITY.md §3)
 */
export function middleware(req: NextRequest): NextResponse {
  const nonce = createNonce()
  const csp = contentSecurityPolicy(nonce)

  // Next.js 가 자기 인라인 스크립트에 nonce 를 붙이도록 요청 헤더로 전달한다.
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('content-security-policy', csp)
  const planVariant = getPlanVariantByRoute(req.nextUrl.pathname)
  const isEnglish =
    planVariant?.language === 'en' ||
    req.nextUrl.searchParams.get('lang') === 'en'
  requestHeaders.set('x-ilog-locale', isEnglish ? 'en' : 'ko')

  const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) =>
    req.cookies.has(name),
  )
  const usesDevelopmentBrowsePreview =
    process.env.NODE_ENV === 'development' &&
    !process.env.DATABASE_URL &&
    req.nextUrl.pathname === '/browse'

  let response: NextResponse
  if (
    needsAuth(req.nextUrl.pathname) &&
    !hasSessionCookie &&
    !usesDevelopmentBrowsePreview
  ) {
    const loginUrl = new URL('/login', req.nextUrl.origin)
    loginUrl.searchParams.set(
      'next',
      `${req.nextUrl.pathname}${req.nextUrl.search}`,
    )
    response = NextResponse.redirect(loginUrl)
  } else if (planVariant !== null && planVariant.route !== '/ads-plan') {
    const planUrl = req.nextUrl.clone()
    planUrl.pathname = '/ads-plan'
    planUrl.searchParams.set('lang', planVariant.language)
    planUrl.searchParams.set('market', planVariant.region.toLowerCase())
    response = NextResponse.rewrite(planUrl, {
      request: { headers: requestHeaders },
    })
  } else {
    response = NextResponse.next({ request: { headers: requestHeaders } })
  }

  applySecurityHeaders(response.headers, csp)
  if (isNonIndexablePath(req.nextUrl.pathname)) {
    response.headers.set('x-robots-tag', 'noindex, follow')
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
