import type { Metadata } from 'next'
import { Suspense, type ReactNode } from 'react'

import { AuthRecoveryShell } from '@/src/components/auth/AuthRecoveryShell'
import { VerifyStatus } from '@/src/components/auth/VerifyStatus'

/**
 * CSP nonce 는 요청마다 달라지므로 HTML 을 빌드 시점에 미리 만들 수 없다.
 * 정적 프리렌더된 페이지의 인라인 스크립트에는 nonce 가 붙지 않고, 우리 CSP 는
 * `unsafe-inline` 을 허용하지 않으므로 브라우저가 그것을 차단한다. 그러면
 * 하이드레이션이 일어나지 않아 폼이 동작하지 않는다. (07_AUTH_SECURITY.md §6)
 */
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '이메일 인증',
  robots: { index: false, follow: false },
}

export default async function VerifyPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ lang?: string }>
}): Promise<ReactNode> {
  const english = (await searchParams).lang === 'en'
  return (
    <AuthRecoveryShell english={english} mode="verification">
      {/* useSearchParams 를 쓰는 컴포넌트는 Suspense 경계가 필요하다. */}
      <Suspense
        fallback={
          <p className="ilog-login-google-wait" role="status">
            {english ? 'Checking verification…' : '인증을 확인하고 있습니다'}
          </p>
        }
      >
        <VerifyStatus />
      </Suspense>
    </AuthRecoveryShell>
  )
}
