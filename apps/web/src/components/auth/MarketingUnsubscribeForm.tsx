'use client'

import Link from 'next/link'
import React, { useState, type ReactNode } from 'react'

import { NoticeScreen } from '@/src/components/layout/NoticeScreen'

export function MarketingUnsubscribeForm({
  token,
}: {
  readonly token: string
}): ReactNode {
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>(
    'idle',
  )

  async function unsubscribe(): Promise<void> {
    setState('saving')
    try {
      const response = await fetch(
        `/api/marketing/unsubscribe?token=${encodeURIComponent(token)}`,
        { method: 'POST' },
      )
      setState(response.ok ? 'done' : 'error')
    } catch {
      setState('error')
    }
  }

  if (state === 'done')
    return (
      <NoticeScreen
        alert
        title="수신거부가 끝났습니다"
        description="앞으로 마케팅 이메일을 보내지 않습니다."
        actions={<Link href="/">홈으로</Link>}
      />
    )
  if (token === '' || state === 'error')
    return (
      <NoticeScreen
        alert
        title="수신거부를 처리하지 못했습니다"
        description="링크가 만료되었거나 잘못되었습니다. 메일의 수신거부 링크를 다시 눌러 주세요."
        actions={<Link href="/">홈으로</Link>}
      />
    )
  return (
    <NoticeScreen
      title="마케팅 이메일 수신거부"
      description="신작, 이벤트, 서비스 소식 이메일을 더 이상 보내지 않습니다."
      actions={
        <>
          <button
            type="button"
            disabled={state === 'saving'}
            aria-busy={state === 'saving'}
            onClick={() => void unsubscribe()}
          >
            {state === 'saving' ? '처리 중' : '수신거부'}
          </button>
          <Link href="/">홈으로</Link>
        </>
      }
    />
  )
}
