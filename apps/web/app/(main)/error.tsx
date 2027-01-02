'use client'

import type { ReactNode } from 'react'

import { RetryNotice } from '@/src/components/layout/RetryNotice'

export default function MainError({
  reset,
}: {
  readonly reset: () => void
}): ReactNode {
  return <RetryNotice inShell reset={reset} />
}
