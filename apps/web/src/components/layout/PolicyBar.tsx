import Link from 'next/link'
import React, { type ReactNode } from 'react'

import { LeftBrandLogo } from '@/src/components/brand/LeftBrandLogo'

/** 약관·개인정보 처리방침 위의 로고와 홈 링크. */
export function PolicyBar(): ReactNode {
  return (
    <div className="policy-bar">
      <Link href="/" aria-label="드림픽소 홈">
        <span className="policy-logo-white">
          <LeftBrandLogo priority />
        </span>
        <span className="policy-logo-ink">
          <LeftBrandLogo variant="ink" priority />
        </span>
      </Link>
      <Link href="/">홈으로</Link>
    </div>
  )
}
