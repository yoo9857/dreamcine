import { AppError, can } from '@aidream/core'
import {
  findPlaybackEpisode,
  hasBlockBetween,
  type PlaybackEpisodeRecord,
} from '@aidream/db'

import { actorFromSession } from '@/src/auth/actor'
import type { RouteSession } from '@/src/auth/types'
import { verifyAgeVerification } from '@/src/lib/age-verification'

export interface ViewEpisodeInput {
  readonly episodeId: string
  readonly session: RouteSession | null
  readonly cookieHeader: string | null
  readonly now: Date
}

export interface ViewableEpisode {
  readonly episode: PlaybackEpisodeRecord
  /** 자기 작품이거나 심사 권한이 있다. */
  readonly isManager: boolean
}

export interface ViewEpisodeDependencies {
  readonly findEpisode: typeof findPlaybackEpisode
  readonly hasBlock: typeof hasBlockBetween
}

/**
 * 이 사람이 이 회차를 볼 수 있는지 판정한다. 공개 상태, 차단, 연령 확인을 본다.
 * 재생 정보와 회차 열기가 같은 판정을 써야 볼 수 없는 회차에 포인트를 쓰지 않는다.
 */
export async function loadViewableEpisode(
  input: ViewEpisodeInput,
  dependencies: ViewEpisodeDependencies = {
    findEpisode: findPlaybackEpisode,
    hasBlock: hasBlockBetween,
  },
): Promise<ViewableEpisode> {
  const episode = await dependencies.findEpisode(input.episodeId)
  if (episode === null) throw new AppError('E_EPISODE_NOT_FOUND')
  const isManager = can(actorFromSession(input.session), 'episode.hide', {
    ownerId: episode.ownerId,
  })
  if (episode.status !== 'PUBLISHED' && !isManager) {
    throw new AppError('E_EPISODE_NOT_PUBLISHED')
  }
  if (
    input.session !== null &&
    (await dependencies.hasBlock(input.session.userId, episode.ownerId))
  ) {
    throw new AppError('E_SOCIAL_BLOCKED')
  }
  if (episode.ageRating !== 'ALL') {
    const secret = process.env.AUTH_SECRET
    if (
      secret === undefined ||
      !verifyAgeVerification({
        cookieHeader: input.cookieHeader,
        episodeId: episode.id,
        ageRating: episode.ageRating,
        now: input.now,
        secret,
      })
    )
      throw new AppError('E_PERM_AGE_RESTRICTED')
  }
  return { episode, isManager }
}
