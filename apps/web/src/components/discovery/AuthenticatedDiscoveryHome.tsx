import Link from 'next/link'
import React, { type ReactNode } from 'react'

import { LIMITS, type FeedItem } from '@aidream/core'

import type { RouteSession } from '@/src/auth/types'
import { getFeed } from '@/src/services/feed/get-feed'
import { getSeries } from '@/src/services/series/get-series'
import { browseAdOn, koreanDate, openCallsOn } from '@/src/lib/listing-dates'

import { heroStories } from './browse-lineup'
import { BrowseHero, type HeroSlide } from './BrowseHero'
import { DiscoveryAd } from './DiscoveryAd'
import { DiscoveryCreatorCta } from './DiscoveryCreatorCta'
import { DiscoveryFooter } from './DiscoveryFooter'
import { DiscoveryOpenCalls } from './DiscoveryOpenCalls'
import { DiscoveryStoryShelves } from './DiscoveryStoryShelves'
import { DiscoveryTopbar } from './DiscoveryTopbar'
import styles from './browse-home.module.css'

const discoveryTabs = [
  { href: '/browse', label: '전체' },
  { href: '/works?sort=latest', label: '새로 올라온' },
  { href: '/following', label: '팔로잉' },
  { href: '/works?sort=popular', label: '인기 작품' },
  { href: '/works?format=long', label: '롱폼' },
  { href: '/works?format=short', label: '숏폼' },
  { href: '/u/higgsfield', label: '큐레이션' },
  { href: '/events', label: '공모전·영화제' },
] as const

const developmentBrowseItem = {
  episodeId: 'preview-red-horizon',
  title: '첫 번째 장면 · 비가 그친 뒤',
  thumbUrl: '/brand/works/red-horizon.png',
  durationSec: 1482,
  ageRating: 'ALL',
  viewCount: '12840',
  likeCount: 926,
  publishedAt: '2026-08-24T12:00:00.000Z',
  series: {
    id: 'preview-red-horizon',
    title: '붉은 지평선 너머',
    slug: 'red-horizon',
  },
  creator: {
    handle: 'hanbin',
    displayName: '한빈',
    avatarUrl: null,
    tier: 'BRONZE',
    isVerified: false,
  },
  isLiked: false,
} satisfies FeedItem

const developmentBrowseShorts = [
  {
    episodeId: 'preview-paper-dance',
    title: '종이비가 내리는 순간',
    thumbUrl: '/brand/works/paper-dance.png',
    durationSec: 47,
    viewCount: '23410',
    series: {
      id: 'preview-paper-dance',
      title: '종이비가 내리는 순간',
      slug: 'paper-dance',
      workType: 'SHORT_FORM',
    },
  },
  {
    episodeId: 'preview-city-short',
    title: '네온이 꺼지기 전',
    thumbUrl: '/brand/posters/city.png',
    durationSec: 72,
    viewCount: '18800',
    series: {
      id: 'preview-city-short',
      title: '네온이 꺼지기 전',
      slug: 'city-short',
      workType: 'SHORT_FORM',
    },
  },
] as const

const developmentBrowseItems: readonly FeedItem[] = [
  developmentBrowseItem,
  ...developmentBrowseShorts.map((item) => ({
    ...developmentBrowseItem,
    ...item,
    aspectRatio: 9 / 16,
  })),
]

function DiscoveryTabs(): ReactNode {
  return (
    <nav className={styles.tabs} aria-label="콘텐츠 탐색">
      {discoveryTabs.map((tab) => (
        <Link
          href={tab.href}
          {...(tab.href === '/browse' ? { 'aria-current': 'page' } : {})}
          key={tab.label}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

async function heroSlides(
  items: readonly FeedItem[],
  isDevelopmentPreview: boolean,
): Promise<readonly HeroSlide[]> {
  return Promise.all(
    heroStories(items).map(async (story) => {
      const detail = isDevelopmentPreview
        ? null
        : await getSeries(story.seriesId).catch(() => null)
      const synopsis = detail?.series.synopsis?.trim() ?? ''
      return { ...story, synopsis: synopsis === '' ? null : synopsis }
    }),
  )
}

async function PopularDiscovery({
  session,
}: {
  readonly session: RouteSession
}): Promise<ReactNode> {
  const isDevelopmentPreview =
    process.env.NODE_ENV === 'development' && !process.env.DATABASE_URL
  const [page, latest] = isDevelopmentPreview
    ? [
        { items: developmentBrowseItems, nextCursor: null },
        { items: developmentBrowseItems, nextCursor: null },
      ]
    : await Promise.all([
        getFeed({ type: 'popular', limit: 20 }, session),
        getFeed({ type: 'latest', limit: LIMITS.FEED_PAGE_MAX }, session),
      ])
  const today = koreanDate(new Date())
  const slides = await heroSlides(page.items, isDevelopmentPreview)

  return (
    <>
      <div className={styles.lead}>
        <DiscoveryTabs />
        {slides.length === 0 ? (
          <section
            className={styles.empty}
            aria-labelledby="empty-discovery-title"
          >
            <h1 id="empty-discovery-title">아직 공개된 작품이 없습니다</h1>
            <p>새로운 작품이 공개되면 이곳에서 가장 먼저 소개합니다.</p>
            <Link href="/creators">크리에이터 둘러보기</Link>
          </section>
        ) : (
          <BrowseHero slides={slides} />
        )}
      </div>
      <div className={styles.sections}>
        <DiscoveryStoryShelves
          items={page.items}
          latestItems={latest.items}
          after={{
            trending: (
              <div className={styles.inset} key="open-calls">
                <DiscoveryOpenCalls calls={openCallsOn(today)} />
              </div>
            ),
            latest: (
              <div className={styles.inset} key="ad">
                <DiscoveryAd ad={browseAdOn(today)} />
              </div>
            ),
          }}
        />
      </div>
    </>
  )
}

export async function AuthenticatedDiscoveryHome({
  session,
}: {
  readonly session: RouteSession
}): Promise<ReactNode> {
  // Keep the route's single loading boundary until the first home view is ready.
  // Streaming another fallback here flashes a promotional hero before the feed.
  const content = await PopularDiscovery({ session })
  return (
    <div className={`discovery-home ${styles.page ?? ''}`} id="discovery-top">
      <DiscoveryTopbar user={session.user} />
      {content}
      <DiscoveryCreatorCta />
      <DiscoveryFooter handle={session.user.handle} />
    </div>
  )
}
