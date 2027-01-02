import type { ReactNode } from 'react'

import { getServerSession } from '@/src/auth/server-session'
import { FeedList } from '@/src/components/feed/FeedList'
import type { Metadata } from 'next'
import {
  ShelfEmpty,
  ShelfGrid,
  ShelfPage,
} from '@/src/components/shelf/ShelfPage'
import { ShelfPicks } from '@/src/components/shelf/ShelfPicks'
import { getFeed } from '@/src/services/feed/get-feed'
import { getTagFeed } from '@/src/services/feed/search'
import { absoluteUrlOrNull } from '@/src/lib/site-url'

/**
 * 주소의 태그를 사람이 읽는 글자로 되돌린다. 한글 태그는 주소에 `%EB…` 로
 * 들어오므로, 되돌리지 않으면 제목이 깨지고 작품도 찾지 못한다.
 */
function readTag(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * 태그 피드.
 *
 * `follow` 는 켜두되 `index` 도 켠다 — 태그는 사람이 실제로 검색하는 축이다.
 * 다만 canonical 을 태그 경로로 고정해, 쿼리스트링이 붙은 변형이 중복 색인되지
 * 않게 한다.
 */
export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ tag: string }>
}): Promise<Metadata> {
  const decoded = readTag((await params).tag)
  const canonical = absoluteUrlOrNull(`/tags/${encodeURIComponent(decoded)}`)
  return {
    title: `#${decoded}`,
    description: `#${decoded} 태그가 붙은 드림픽소 작품 모음`,
    keywords: [decoded],
    ...(canonical === null ? {} : { alternates: { canonical } }),
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      title: `#${decoded} · 드림픽소`,
      description: `#${decoded} 태그가 붙은 드림픽소 작품 모음`,
      siteName: '드림픽소',
      ...(canonical === null ? {} : { url: canonical }),
    },
  }
}

export default async function TagPage({
  params,
}: {
  readonly params: Promise<{ tag: string }>
}): Promise<ReactNode> {
  const tag = readTag((await params).tag)
  const session = await getServerSession()
  const page = await getTagFeed(tag, { limit: 20 }, session)
  const picks =
    page.items.length === 0
      ? (await getFeed({ type: 'popular', limit: 8 }, session)).items
      : []
  return (
    <ShelfPage
      user={session?.user ?? null}
      title={`#${tag}`}
      description="이 태그가 붙은 작품입니다."
    >
      {page.items.length === 0 ? (
        <>
          <ShelfEmpty
            title="이 태그가 붙은 작품이 아직 없습니다"
            description="다른 작품에서 새로운 이야기를 찾아보세요."
            href="/works"
            action="작품 둘러보기"
          />
          <ShelfPicks title="지금 많이 보는 작품" items={picks} />
        </>
      ) : (
        <ShelfGrid>
          <FeedList
            type="latest"
            initialItems={page.items}
            initialCursor={page.nextCursor}
            endpoint={`/api/tags/${encodeURIComponent(tag)}/episodes?limit=20`}
          />
        </ShelfGrid>
      )}
    </ShelfPage>
  )
}
