'use client'

import {
  ChevronLeft,
  CircleUserRound,
  Clapperboard,
  Plus,
  Settings,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { type ReactNode } from 'react'

import { LeftBrandLogo } from '@/src/components/brand/LeftBrandLogo'
import '@/src/components/creator/creator-fonts.css'

/**
 * 스튜디오의 틀. 왼쪽은 갈 곳, 위는 할 일 하나(올리기)다.
 *
 * 올리기는 메뉴에 넣지 않는다. 예전에는 "업로드" 와 "새 시리즈" 가 메뉴에
 * 나란히 있어 어디서 시작할지 헷갈렸다. 진입점은 위쪽 버튼 하나다.
 */
export function StudioShell({
  children,
  displayName,
  handle,
  creator = true,
}: {
  readonly children: ReactNode
  readonly displayName: string
  readonly handle: string
  /** 아직 한 편도 올리지 않은 사람에게는 작품 화면이 없다. */
  readonly creator?: boolean
}): ReactNode {
  const pathname = usePathname()
  const initial = displayName.trim().slice(0, 1).toUpperCase() || 'I'
  const uploading = pathname === '/upload'

  return (
    <div className="studio-shell" data-uploading={uploading}>
      <aside className="studio-sidebar">
        <div className="studio-brand-row">
          <Link
            href={creator ? '/studio' : '/upload'}
            aria-label="드림픽소 스튜디오 홈"
          >
            <LeftBrandLogo variant="mark" priority />
          </Link>
          <span>스튜디오</span>
        </div>

        <nav className="studio-nav" aria-label="스튜디오 메뉴">
          {creator ? (
            <Link
              href="/studio"
              aria-current={
                pathname === '/studio' || pathname.startsWith('/studio/series/')
                  ? 'page'
                  : undefined
              }
            >
              <Clapperboard aria-hidden="true" />
              <span>내 작품</span>
            </Link>
          ) : null}
          <Link href={`/u/${handle}`}>
            <CircleUserRound aria-hidden="true" />
            <span>내 채널</span>
          </Link>
          <Link href="/account#profile">
            <Settings aria-hidden="true" />
            <span>프로필 설정</span>
          </Link>
          <Link href="/" className="studio-exit-link">
            <ChevronLeft aria-hidden="true" />
            <span>드림픽소 홈</span>
          </Link>
        </nav>
      </aside>

      <div className="studio-workspace">
        <header className="studio-topbar">
          <Link
            href="/"
            className="studio-topbar-brand"
            aria-label="드림픽소 홈"
          >
            <LeftBrandLogo variant="mark" />
          </Link>
          {uploading ? (
            creator ? (
              // 폰에서는 올리는 동안 아래 메뉴를 접는다. 돌아갈 길은 여기다.
              <Link href="/studio" className="studio-topbar-works">
                내 작품
              </Link>
            ) : null
          ) : (
            <Link href="/upload" className="studio-topbar-create">
              <Plus aria-hidden="true" />
              <span>올리기</span>
            </Link>
          )}
          <Link href={`/u/${handle}`} className="studio-identity">
            <span className="studio-avatar" aria-hidden="true">
              {initial}
            </span>
            <span>
              <strong>{displayName}</strong>
              <small>@{handle}</small>
            </span>
          </Link>
        </header>
        <div className="studio-page">{children}</div>
      </div>
    </div>
  )
}
