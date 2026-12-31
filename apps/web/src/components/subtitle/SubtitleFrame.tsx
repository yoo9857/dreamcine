'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import React, { useRef, type ReactNode } from 'react'

import { useVisibleArea } from './use-visible-area'

/** 자막 화면의 공통 틀. 스튜디오 메뉴를 걷어 내고 화면 전체를 쓴다. */
export function SubtitleFrame({
  title,
  backHref,
  onBack,
  status,
  tools,
  children,
}: {
  readonly title: string
  readonly backHref: string
  /** 화면 안의 앞 자리로 돌아간다. 없으면 자막 화면을 나간다. */
  readonly onBack?: (() => void) | undefined
  readonly status?: ReactNode
  readonly tools?: ReactNode
  readonly children: ReactNode
}): ReactNode {
  const frame = useRef<HTMLDivElement>(null)
  useVisibleArea(frame)
  return (
    <div ref={frame} className="studio-subtitle-frame">
      <header className="studio-subtitle-bar">
        {onBack === undefined ? (
          <Link href={backHref} aria-label="콘텐츠 목록으로 돌아가기">
            <ArrowLeft aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" aria-label="자막 목록으로" onClick={onBack}>
            <ArrowLeft aria-hidden="true" />
          </button>
        )}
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
