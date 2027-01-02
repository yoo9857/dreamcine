import type { NotifType } from '@aidream/core'

import { moderationNotificationLabel } from './moderation/notification-label'

/** 상단 바의 종과 알림 화면이 함께 쓰는 문구와 이동할 곳. */
const LABELS: Readonly<Record<NotifType, string>> = {
  NEW_FOLLOWER: '새 팔로워가 생겼습니다.',
  NEW_LIKE: '에피소드에 새 좋아요가 있습니다.',
  NEW_COMMENT: '에피소드에 새 댓글이 있습니다.',
  NEW_EPISODE: '팔로우한 크리에이터가 새 에피소드를 공개했습니다.',
  TRANSCODE_DONE: '영상 변환이 완료되었습니다.',
  TRANSCODE_FAILED:
    '영상 변환에 실패했습니다. 스튜디오에서 다시 시도해 주세요.',
  PUBLISH_FAILED: '에피소드 공개에 실패했습니다. 스튜디오에서 확인해 주세요.',
  MODERATION: '콘텐츠 심사 결과가 도착했습니다.',
  SUBTITLE_DONE: '한국어 자막이 완성되었습니다. 문장을 확인해 보세요.',
  SUBTITLE_FAILED: '자막을 만들지 못했습니다. 스튜디오에서 다시 시도해 주세요.',
}

export interface NotificationLike {
  readonly type: string
  readonly payload?: unknown
}

export function notificationLabel(item: NotificationLike): string {
  if (item.type === 'MODERATION')
    return moderationNotificationLabel(item.payload)
  return item.type in LABELS
    ? LABELS[item.type as NotifType]
    : '새 알림이 있습니다.'
}

function stringField(payload: unknown, key: string): string | null {
  if (typeof payload !== 'object' || payload === null) return null
  const value = (payload as Record<string, unknown>)[key]
  return typeof value === 'string' && value !== '' ? value : null
}

/** 알림이 가리키는 곳. 갈 곳이 분명한 것만 링크로 만든다. */
export function notificationHref(item: NotificationLike): string | null {
  const episodeId = stringField(item.payload, 'episodeId')
  switch (item.type) {
    case 'NEW_LIKE':
    case 'NEW_COMMENT':
    case 'NEW_EPISODE':
      return episodeId === null ? null : `/watch/${episodeId}`
    case 'TRANSCODE_DONE':
    case 'TRANSCODE_FAILED':
      return '/studio/upload'
    case 'PUBLISH_FAILED':
      return '/studio/content'
    case 'SUBTITLE_DONE':
    case 'SUBTITLE_FAILED': {
      const seriesId = stringField(item.payload, 'seriesId')
      return seriesId === null || episodeId === null
        ? '/studio/content'
        : `/studio/series/${seriesId}/episodes/${episodeId}/subtitles${item.type === 'SUBTITLE_DONE' ? '?language=ko' : ''}`
    }
    default:
      return null
  }
}
