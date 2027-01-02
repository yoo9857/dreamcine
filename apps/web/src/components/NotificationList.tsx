'use client'

import {
  NotifType,
  NotificationPayloadSchema,
  type Notification,
} from '@aidream/core'
import {
  Bell,
  Captions,
  CircleAlert,
  Clapperboard,
  Heart,
  MessageCircle,
  ShieldCheck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import React, { type ReactNode, useState } from 'react'
import { z } from 'zod'

import { listTime } from '@/src/components/messages/format-time'
import { koMessages } from '@/src/lib/messages/ko'

import styles from './notification-list.module.css'
import { notificationHref, notificationLabel } from './notification-view'

const MESSAGES = koMessages().social

const ICONS: Readonly<Record<Notification['type'], LucideIcon>> = {
  NEW_FOLLOWER: UserPlus,
  NEW_LIKE: Heart,
  NEW_COMMENT: MessageCircle,
  NEW_EPISODE: Clapperboard,
  TRANSCODE_DONE: Clapperboard,
  TRANSCODE_FAILED: CircleAlert,
  PUBLISH_FAILED: CircleAlert,
  MODERATION: ShieldCheck,
  SUBTITLE_DONE: Captions,
  SUBTITLE_FAILED: CircleAlert,
}

const PageSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      type: z.enum(NotifType),
      payload: NotificationPayloadSchema,
      readAt: z.coerce.date().nullable(),
      createdAt: z.coerce.date(),
    }),
  ),
  nextCursor: z.string().nullable(),
})

export function NotificationList({
  initialItems,
  initialCursor = null,
}: {
  readonly initialItems: readonly Notification[]
  readonly initialCursor?: string | null
}): ReactNode {
  const [items, setItems] = useState(initialItems)
  const [cursor, setCursor] = useState(initialCursor)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const unreadIds = items
    .filter((item) => item.readAt === null)
    .map((item) => item.id)

  async function markRead(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return
    const sent = ids.slice(0, 100)
    const response = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // 알림을 눌러 다른 화면으로 넘어가도 읽음 표시가 끊기지 않게 한다.
      keepalive: true,
      body: JSON.stringify({ ids: sent }),
    }).catch(() => null)
    if (!response?.ok) return
    const readAt = new Date()
    setItems((current) =>
      current.map((item) =>
        sent.includes(item.id) && item.readAt === null
          ? { ...item, readAt }
          : item,
      ),
    )
  }

  async function loadMore(): Promise<void> {
    if (cursor === null || loading) return
    setLoading(true)
    setFailed(false)
    try {
      const response = await fetch(
        `/api/notifications?limit=20&cursor=${encodeURIComponent(cursor)}`,
        { cache: 'no-store', credentials: 'same-origin' },
      )
      if (!response.ok)
        throw new Error(`notifications: ${String(response.status)}`)
      const page = PageSchema.parse(await response.json())
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id))
        return [...current, ...page.items.filter((item) => !seen.has(item.id))]
      })
      setCursor(page.nextCursor)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }

  if (items.length === 0)
    return (
      <div className={styles.empty}>
        <Bell aria-hidden="true" />
        <strong>{MESSAGES.notificationEmpty}</strong>
        <p>팔로우한 작가의 새 작품과 내 작품의 반응을 알려 드립니다.</p>
      </div>
    )
  return (
    <section className={styles.list} aria-label="알림 목록">
      <div className={styles.tools}>
        <p>읽지 않은 알림 {unreadIds.length}개</p>
        <button
          type="button"
          disabled={unreadIds.length === 0}
          onClick={() => void markRead(unreadIds)}
        >
          {MESSAGES.markAllRead}
        </button>
      </div>
      <ol>
        {items.map((item) => {
          const Icon = ICONS[item.type]
          const href = notificationHref(item)
          const unread = item.readAt === null
          const body = (
            <>
              <i
                className={item.type.endsWith('_FAILED') ? styles.alert : ''}
                aria-hidden="true"
              >
                <Icon />
              </i>
              <span>
                <b>{notificationLabel(item)}</b>
                <time dateTime={item.createdAt.toISOString()}>
                  {listTime(item.createdAt.toISOString())}
                </time>
              </span>
              {unread ? <em aria-label="읽지 않음" role="img" /> : null}
            </>
          )
          return (
            <li key={item.id} className={unread ? styles.unread : ''}>
              {href !== null ? (
                <Link href={href} onClick={() => void markRead([item.id])}>
                  {body}
                </Link>
              ) : (
                <div>{body}</div>
              )}
            </li>
          )
        })}
      </ol>
      {cursor === null ? null : (
        <div className={styles.more}>
          {failed ? <p role="alert">알림을 더 불러오지 못했습니다.</p> : null}
          <button
            type="button"
            disabled={loading}
            aria-busy={loading}
            onClick={() => void loadMore()}
          >
            {loading ? '불러오는 중' : '지난 알림 더 보기'}
          </button>
        </div>
      )}
    </section>
  )
}
