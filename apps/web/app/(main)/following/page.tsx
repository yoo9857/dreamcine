import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { getServerSession } from '@/src/auth/server-session'
import { FeedList } from '@/src/components/feed/FeedList'
import {
  ShelfEmpty,
  ShelfGrid,
  ShelfPage,
} from '@/src/components/shelf/ShelfPage'
import { ShelfPicks } from '@/src/components/shelf/ShelfPicks'
import { getFeed } from '@/src/services/feed/get-feed'
import type { Metadata } from 'next'

import { absoluteUrlOrNull } from '@/src/lib/site-url'

const CANONICAL = absoluteUrlOrNull('/following')

export const metadata: Metadata = {
  title: '팔로잉',
  description: '팔로우한 크리에이터의 새 회차.',
  ...(CANONICAL === null ? {} : { alternates: { canonical: CANONICAL } }),
  robots: { index: false, follow: true },
  openGraph: {
    type: 'website',
    title: '팔로잉 · 드림픽소',
    description: '팔로우한 크리에이터의 새 회차.',
    siteName: '드림픽소',
    ...(CANONICAL === null ? {} : { url: CANONICAL }),
  },
}

export default async function FollowingPage(): Promise<ReactNode> {
  const session = await getServerSession()
  if (session === null) redirect('/login?next=%2Ffollowing')
  const page = await getFeed({ type: 'following', limit: 20 }, session)
  const picks =
    page.items.length === 0
      ? (await getFeed({ type: 'popular', limit: 8 }, session)).items
      : []
  return (
    <ShelfPage
      user={session.user}
      title="팔로잉"
      description="팔로우한 작가의 새 작품입니다."
    >
      {page.items.length === 0 ? (
        <>
          <ShelfEmpty
            title="아직 새 작품이 없습니다"
            description="마음에 드는 작가를 팔로우하면 새 작품이 이곳에 모입니다."
            href="/creators"
            action="작가 둘러보기"
          />
          <ShelfPicks title="지금 많이 보는 작품" items={picks} />
        </>
      ) : (
        <ShelfGrid>
          <FeedList
            type="following"
            initialItems={page.items}
            initialCursor={page.nextCursor}
          />
        </ShelfGrid>
      )}
    </ShelfPage>
  )
}
