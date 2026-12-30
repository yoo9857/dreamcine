'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import React, { useRef, type ReactNode } from 'react'

import { useVisibleArea } from './use-visible-area'

/** 자막 화면의 공통 틀. 스튜디오 메뉴를 걷어 내고 화면 전체를 쓴다. */
export function SubtitleFrame({
  title,
  backHref,
  status,
  tools,
  children,
}: {
  readonly title: string
  readonly backHref: string
  readonly status?: ReactNode
  readonly tools?: ReactNode
  readonly children: ReactNode
}): ReactNode {
  const frame = useRef<HTMLDivElement>(null)
  useVisibleArea(frame)
  return (
    <div ref={frame} className="studio-subtitle-frame">
      <header className="studio-subtitle-bar">
        <Link href={backHref} aria-label="콘텐츠 목록으로 돌아가기">
          <ArrowLeft aria-hidden="true" />
        </Link>
        <div>
          <h1>{title}</h1>
          {status}
        </div>
        {tools}
      </header>
      {children}
    </div>
  )
}
