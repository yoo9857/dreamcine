'use client'

import type { ReactNode } from 'react'

import { RetryNotice } from '@/src/components/layout/RetryNotice'

/** 전역 오류 경계. 08_UIUX_SPEC.md §3 — 오류 상태는 항상 재시도 수단을 가진다. */
export default function GlobalError({
  reset,
}: {
  readonly error: Error & { digest?: string }
  readonly reset: () => void
}): ReactNode {
  return <RetryNotice reset={reset} />
}
