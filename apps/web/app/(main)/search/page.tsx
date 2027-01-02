import type { ReactNode } from 'react'

import { SearchResults } from '@/src/components/feed/SearchResults'
import { getServerSession } from '@/src/auth/server-session'
import { DiscoveryFooter } from '@/src/components/discovery/DiscoveryFooter'
import type { Metadata } from 'next'

import { absoluteUrlOrNull } from '@/src/lib/site-url'
import '@/src/styles/search.css'

const CANONICAL = absoluteUrlOrNull('/search')

export const metadata: Metadata = {
  title: '검색',
  description: '드림픽소 작품·회차·크리에이터 검색.',
  ...(CANONICAL === null ? {} : { alternates: { canonical: CANONICAL } }),
  robots: { index: false, follow: true },
  openGraph: {
    type: 'website',
    title: '검색 · 드림픽소',
    description: '드림픽소 작품·회차·크리에이터 검색.',
    siteName: '드림픽소',
    ...(CANONICAL === null ? {} : { url: CANONICAL }),
  },
}

export default async function SearchPage(): Promise<ReactNode> {
  const session = await getServerSession()
  return (
    // 이 화면은 늘 어둡다. 기기가 밝은 모드여도 카드와 자리표시가 어두운 색을 쓴다.
    <div
      className="discovery-home search-page"
      id="discovery-top"
      data-theme="dark"
    >
      <SearchResults user={session?.user ?? null} />
      <DiscoveryFooter handle={session?.user.handle ?? null} />
    </div>
  )
}
