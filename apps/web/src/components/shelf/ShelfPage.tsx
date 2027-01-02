import Link from 'next/link'
import React, { type ReactNode } from 'react'

import type { SessionUser } from '@/src/auth/types'
import { DiscoveryFooter } from '@/src/components/discovery/DiscoveryFooter'
import { DiscoveryTopbar } from '@/src/components/discovery/DiscoveryTopbar'

import styles from './shelf-page.module.css'

/** 상단 바 · 제목 · 본문 · 바닥글로 된 목록 화면의 틀(팔로잉, 태그, 알림). */
export function ShelfPage({
  user,
  title,
  description,
  narrow = false,
  children,
}: {
  readonly user: SessionUser | null
  readonly title: string
  readonly description: string
  /** 글 위주 목록은 좁게, 작품 목록은 넓게 쓴다. */
  readonly narrow?: boolean
  readonly children: ReactNode
}): ReactNode {
  return (
    <div className={styles.page} id="discovery-top" data-theme="dark">
      <DiscoveryTopbar user={user} />
      <div
        className={`${styles.body ?? ''}${narrow ? ` ${styles.narrow ?? ''}` : ''}`}
      >
        <header className={styles.head}>
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        {children}
      </div>
      <DiscoveryFooter handle={user?.handle ?? null} />
    </div>
  )
}

/** 아직 보여 줄 것이 없을 때. 다음에 갈 곳을 늘 하나 준다. */
export function ShelfEmpty({
  title,
  description,
  href,
  action,
}: {
  readonly title: string
  readonly description: string
  readonly href: string
  readonly action: string
}): ReactNode {
  return (
    <div className={styles.empty}>
      <strong>{title}</strong>
      <p>{description}</p>
      <Link href={href}>{action}</Link>
    </div>
  )
}

/** 안에 든 회차 카드를 작품 화면의 카드와 같은 모양으로 그린다. */
export function ShelfGrid({
  children,
}: {
  readonly children: ReactNode
}): ReactNode {
  return <div className={styles.cards}>{children}</div>
}
