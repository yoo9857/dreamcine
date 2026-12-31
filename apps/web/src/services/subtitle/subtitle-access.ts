import { AppError, can } from '@aidream/core'
import { findSubtitleEpisode, type SubtitleEpisodeRecord } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

export type SubtitleAsset = NonNullable<SubtitleEpisodeRecord['asset']>

export interface OwnedSubtitleEpisode {
  readonly id: string
  readonly spokenLanguage: string
  readonly asset: SubtitleAsset | null
}

/** 자막은 작품의 일부다. 회차를 고칠 수 있는 사람만 만들고 고친다. */
export async function ownedSubtitleEpisode(
  session: RouteSession,
  episodeId: string,
): Promise<OwnedSubtitleEpisode> {
  const episode = await findSubtitleEpisode(episodeId)
  if (episode === null) throw new AppError('E_EPISODE_NOT_FOUND')
  const actor = {
    id: session.userId,
    role: session.user.role,
    status: session.user.status,
    emailVerified: session.user.emailVerified,
  }
  if (!can(actor, 'episode.update', { ownerId: episode.ownerId }))
    throw new AppError('E_PERM_NOT_OWNER')
  return {
    id: episode.id,
    spokenLanguage: episode.language,
    asset: episode.asset,
  }
}

/** 받아쓸 소리가 준비된 영상만. */
export function readyAsset(
  episode: OwnedSubtitleEpisode,
): SubtitleAsset & { readonly durationSec: number } {
  const asset = episode.asset
  if (asset?.status !== 'READY' || asset.durationSec === null)
    throw new AppError('E_ASSET_NOT_READY')
  return { ...asset, durationSec: asset.durationSec }
}
