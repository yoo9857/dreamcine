'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { type ReactNode } from 'react'

import { NoticeScreen } from '@/src/components/layout/NoticeScreen'
import { usePolling } from '@/src/components/messages/use-polling'

const CHECK_MS = 20_000

/** 영상이 아직 변환 중일 때. 준비되면 스스로 재생 화면으로 바뀐다. */
export function PreparingNotice(): ReactNode {
  const router = useRouter()
  usePolling(() => {
    router.refresh()
    return Promise.resolve()
  }, CHECK_MS)
  return (
    <NoticeScreen
      inShell
      title="영상을 준비하고 있습니다"
      description="변환이 끝나면 이 화면에서 바로 재생됩니다. 잠시만 기다려 주세요."
      actions={
        <>
          <Link href="/works">다른 작품 보기</Link>
          <Link href="/">홈으로</Link>
        </>
      }
    />
  )
}
