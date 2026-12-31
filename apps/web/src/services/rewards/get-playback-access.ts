import {
  REWARD_POLICY,
  previewSeconds,
  isVipAt,
  type PlaybackAccess,
} from '@aidream/core'
import { findEpisodeAccess } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'
import type { ViewableEpisode } from '@/src/services/episode/load-viewable-episode'

import { rewardsEnabled } from './rewards-switch'

export interface PlaybackAccessDependencies {
  readonly find: typeof findEpisodeAccess
}

/**
 * 이 회차를 어디까지 볼 수 있는가. 제도가 꺼져 있으면 `null` 이고 모두 열려 있다.
 *
 * 재생을 막지는 않는다. 열지 않은 회차는 앞부분만 보여 주라고 알려 준다. 영상
 * 주소가 공개되어 있어 지금은 앱의 약속일 뿐이다. (T21 "켜기 전에 풀어야 하는 것")
 */
export async function getPlaybackAccess(
  viewable: ViewableEpisode,
  durationSec: number,
  session: RouteSession | null,
  now: Date,
  dependencies: PlaybackAccessDependencies = { find: findEpisodeAccess },
): Promise<PlaybackAccess | null> {
  if (!rewardsEnabled()) return null
  const record =
    session === null
      ? null
      : await dependencies.find(session.userId, viewable.episode.id)
  const isVip = isVipAt(record?.vipUntil, now)
  const isManager = viewable.isManager || ownsEpisode(viewable, session)
  const isOpen = isVip || isManager || record?.isUnlocked === true
  return {
    isOpen,
    previewSec: isOpen ? null : previewSeconds(durationSec),
    maxQuality: isVip || isManager ? null : REWARD_POLICY.FREE_MAX_QUALITY,
    canDownload: isVip,
  }
}

/** 역할이 내려간 창작자도 자기 작품에는 포인트를 쓰지 않는다. */
export function ownsEpisode(
  viewable: ViewableEpisode,
  session: RouteSession | null,
): boolean {
  return session !== null && viewable.episode.ownerId === session.userId
}
