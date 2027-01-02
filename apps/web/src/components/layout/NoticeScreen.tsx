import Image from 'next/image'
import Link from 'next/link'
import React, { type ReactNode } from 'react'

import { LeftBrandLogo } from '@/src/components/brand/LeftBrandLogo'

import styles from './notice-screen.module.css'

/**
 * 없는 주소와 오류를 알리는 전체 화면. 빈 스크린 앞에 선 관객 장면을 쓴다.
 *
 * `inShell` 은 메뉴(레일·아래 탭)가 떠 있는 화면 안에서 쓸 때다. 메뉴는 남겨
 * 두어, 오류가 나도 다른 화면으로 바로 갈 수 있다.
 */
export function NoticeScreen({
  title,
  description,
  actions,
  alert = false,
  inShell = false,
}: {
  readonly title: string
  readonly description: string
  /** 첫 번째가 주된 행동(빨간 단추)이다. */
  readonly actions: ReactNode
  readonly alert?: boolean
  readonly inShell?: boolean
}): ReactNode {
  const Tag = inShell ? 'div' : 'main'
  return (
    <Tag
      className={`${styles.screen ?? ''}${inShell ? ` ${styles.inShell ?? ''}` : ''}`}
      data-theme="dark"
    >
      <div className={styles.picture} aria-hidden="true">
        <Image
          src="/brand/posters/last-frame.png"
          alt=""
          fill
          priority
          sizes="(max-width: 767px) 100vw, 54vw"
        />
      </div>
      <Link href="/" className={styles.brand}>
        <LeftBrandLogo priority />
      </Link>
      <div className={styles.copy} {...(alert ? { role: 'alert' } : {})}>
        <h1>{title}</h1>
        <p>{description}</p>
        <div className={styles.actions}>{actions}</div>
      </div>
    </Tag>
  )
}
