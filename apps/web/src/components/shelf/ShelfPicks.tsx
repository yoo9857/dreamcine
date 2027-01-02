'use client'

import type { FeedItem } from '@aidream/core'
import Link from 'next/link'
import React, { type ReactNode } from 'react'

import { EpisodeCard } from '@/src/components/feed/EpisodeCard'

import styles from './shelf-page.module.css'

/** 빈 목록 아래에 붙이는 추천 작품. */
export function ShelfPicks({
  title,
  items,
}: {
  readonly title: string
  readonly items: readonly FeedItem[]
}): ReactNode {
  if (items.length === 0) return null
  return (
    <section className={styles.picks} aria-label={title}>
      <div className={styles.picksHead}>
        <h2>{title}</h2>
        <Link href="/works">모두 보기</Link>
      </div>
      <div className={styles.cards}>
        <div className="episode-grid">
          {items.map((item) => (
            <EpisodeCard key={item.episodeId} item={item} />
          ))}
        </div>
      </div>
    </section>
  )
}
