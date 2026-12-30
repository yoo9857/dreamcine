import { AppError, can } from '@aidream/core'
import { findEpisodeForTransition } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { saveEpisodeCover } from './save-episode-cover'

/** 이미 올린 회차의 표지를 고른 그림으로 바꾼다. */
export async function changeEpisodeCover(
  episodeId: string,
  session: RouteSession,
  dataUrl: string,
): Promise<void> {
  const record = await findEpisodeForTransition(episodeId)
  if (record === null) throw new AppError('E_EPISODE_NOT_FOUND')
  const actor = {
    id: session.userId,
    role: session.user.role,
    status: session.user.status,
    emailVerified: session.user.emailVerified,
  }
  if (!can(actor, 'episode.update', { ownerId: record.ownerId })) {
    throw new AppError('E_PERM_NOT_OWNER')
  }
  // 표지는 영상 자산 아래에 저장한다. 영상이 없으면 둘 곳이 없다.
  if (record.episode.assetId === null) throw new AppError('E_ASSET_NOT_FOUND')
  await saveEpisodeCover(episodeId, record.episode.assetId, dataUrl)
}
