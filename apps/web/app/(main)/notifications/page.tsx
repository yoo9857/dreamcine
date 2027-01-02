import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { getServerSession } from '@/src/auth/server-session'
import { NotificationList } from '@/src/components/NotificationList'
import { ShelfPage } from '@/src/components/shelf/ShelfPage'
import { listNotifications } from '@/src/services/notification/list-notifications'

export const metadata: Metadata = {
  title: '알림',
  robots: { index: false, follow: false },
}

export default async function NotificationsPage(): Promise<ReactNode> {
  const session = await getServerSession()
  if (session === null) redirect('/login?next=%2Fnotifications')
  const page = await listNotifications(session, { limit: 20 })
  return (
    <ShelfPage
      user={session.user}
      title="알림"
      description="새 작품, 댓글, 팔로우 소식을 모았습니다."
      narrow
    >
      <NotificationList
        initialItems={page.items}
        initialCursor={page.nextCursor}
      />
    </ShelfPage>
  )
}
