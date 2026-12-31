import { AppError, rewardDay, isVipAt, type EpisodeUnlock } from '@aidream/core'
import { findEpisodeAccess, unlockEpisodeForUser } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'
import { loadViewableEpisode } from '@/src/services/episode/load-viewable-episode'

import { ownsEpisode } from './get-playback-access'
import { getRewards } from './get-rewards'
import { assertRewardsEnabled } from './rewards-switch'

export interface UnlockEpisodeInput {
  readonly episodeId: string
  readonly session: RouteSession
  readonly cookieHeader: string | null
  readonly now: Date
}

export interface UnlockEpisodeDependencies {
  readonly view: typeof loadViewableEpisode
  readonly access: typeof findEpisodeAccess
  readonly unlock: typeof unlockEpisodeForUser
  readonly rewards: typeof getRewards
}

/**
 * 회차를 연다. 무료 편수를 먼저 쓰고 그다음 포인트를 쓴다.
 *
 * VIP 와 자기 작품은 아무것도 쓰지 않고, 연 것으로 적지도 않는다. 구독이 끝나면
 * 그동안 본 회차는 다시 잠긴다.
 */
export async function unlockEpisode(
  input: UnlockEpisodeInput,
  dependencies: UnlockEpisodeDependencies = {
    view: loadViewableEpisode,
    access: findEpisodeAccess,
    unlock: unlockEpisodeForUser,
    rewards: getRewards,
  },
): Promise<EpisodeUnlock> {
  assertRewardsEnabled()
  const { session, now } = input
  const viewable = await dependencies.view(input)
  const { episode } = viewable

  const access = await dependencies.access(session.userId, episode.id)
  const isFree =
    viewable.isManager ||
    ownsEpisode(viewable, session) ||
    isVipAt(access.vipUntil, now)
  if (!isFree && episode.status !== 'PUBLISHED') {
    throw new AppError('E_EPISODE_NOT_PUBLISHED')
  }

  const result = isFree
    ? { isOpen: true, spent: 'NONE' as const }
    : await dependencies.unlock(session.userId, episode.id, rewardDay(now))
  return {
    ...result,
    rewards: await dependencies.rewards(session.userId, now),
  }
}
