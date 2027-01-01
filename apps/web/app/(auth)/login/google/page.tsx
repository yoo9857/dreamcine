import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { AuthRecoveryShell } from '@/src/components/auth/AuthRecoveryShell'
import { GoogleReturn } from '@/src/components/auth/GoogleReturn'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Google 로그인',
  robots: { index: false, follow: false },
}

/** Google 이 사람을 돌려보내는 곳. Google Cloud 에 등록한 주소와 같아야 한다. */
export default function GoogleReturnPage(): ReactNode {
  return (
    <AuthRecoveryShell english={false} mode="google">
      <GoogleReturn />
    </AuthRecoveryShell>
  )
}
