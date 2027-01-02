'use client'

import Link from 'next/link'
import React, { type ReactNode } from 'react'

import { NoticeScreen } from './NoticeScreen'
import { useRetry } from './use-retry'

/** 오류 경계가 보여 주는 전체 화면. */
export function RetryNotice({
  title = '화면을 불러오지 못했습니다',
  reset,
  inShell = false,
}: {
  readonly title?: string
  readonly reset: () => void
  readonly inShell?: boolean
}): ReactNode {
  const { pending, retry } = useRetry(reset)

  return (
    <NoticeScreen
      alert
      inShell={inShell}
      title={title}
      description="잠시 후 다시 시도해 주세요."
      actions={
        <>
          <button
            type="button"
            aria-busy={pending}
            disabled={pending}
            onClick={retry}
          >
            {pending ? '불러오는 중' : '다시 시도'}
          </button>
          <Link href="/">홈으로</Link>
        </>
      }
    />
  )
}
