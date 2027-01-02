'use client'

import type { ReactNode } from 'react'

import { StudioError } from '@/src/components/studio/StudioError'

export default function ErrorPage({
  reset,
}: {
  readonly reset: () => void
}): ReactNode {
  return <StudioError title="회차 화면을 불러오지 못했습니다" reset={reset} />
}
