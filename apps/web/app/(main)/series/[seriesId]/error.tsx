'use client'

import type { ReactNode } from 'react'

import { RetryNotice } from '@/src/components/layout/RetryNotice'

export default function ErrorPage({
  reset,
}: {
  readonly reset: () => void
}): ReactNode {
  return (
    <RetryNotice inShell title="시리즈를 불러오지 못했습니다" reset={reset} />
  )
}
