import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { NoticeScreen } from '@/src/components/layout/NoticeScreen'

export const metadata: Metadata = { title: '페이지를 찾을 수 없습니다' }

export default function NotFound(): ReactNode {
  return (
    <NoticeScreen
      title="페이지를 찾을 수 없습니다"
      description="주소가 바뀌었거나 삭제된 페이지입니다."
      actions={
        <>
          <Link href="/">홈으로</Link>
          <Link href="/works">작품 둘러보기</Link>
        </>
      }
    />
  )
}
