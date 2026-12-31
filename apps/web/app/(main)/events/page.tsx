import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { getServerSession } from '@/src/auth/server-session'
import { DiscoveryFooter } from '@/src/components/discovery/DiscoveryFooter'
import { DiscoveryTopbar } from '@/src/components/discovery/DiscoveryTopbar'
import { EventsBoard } from '@/src/components/events/EventsBoard'
import { koreanDate, openCallsOn } from '@/src/lib/listing-dates'
import '@/src/styles/events.css'

export const metadata: Metadata = {
  title: '이벤트 · ilog',
  description: 'AI 영상을 낼 수 있는 공모전과 영화제를 모았습니다.',
}

export default async function EventsPage(): Promise<ReactNode> {
  const session = await getServerSession()
  return (
    <div className="events-page" id="discovery-top">
      <DiscoveryTopbar user={session ? session.user : null} />
      <EventsBoard calls={openCallsOn(koreanDate(new Date()))} />
      <DiscoveryFooter handle={session?.user.handle ?? null} />
    </div>
  )
}
