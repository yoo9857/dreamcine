'use client'

import Link from 'next/link'
import React, { type ReactNode } from 'react'

import { useRetry } from '@/src/components/layout/use-retry'

import styles from './studio-error.module.css'

/** 스튜디오 안에서 난 오류. 옆 메뉴는 그대로 두고 작업 영역에만 보여 준다. */
export function StudioError({
  title,
  reset,
}: {
  readonly title: string
  readonly reset: () => void
}): ReactNode {
  const { pending, retry } = useRetry(reset)
  return (
    <div className={styles.box} role="alert">
      <h1>{title}</h1>
      <p>저장된 작품은 그대로 있습니다. 잠시 후 다시 시도해 주세요.</p>
      <div>
        <button
          type="button"
          disabled={pending}
          aria-busy={pending}
          onClick={retry}
        >
          {pending ? '불러오는 중' : '다시 시도'}
        </button>
        <Link href="/studio">내 작품으로</Link>
      </div>
    </div>
  )
}
