import type { EpisodeStatus, WorkType } from '@aidream/core'
import {
  getStudioTotals,
  listStudioMediaRecords,
  listStudioWorkRecords,
  type StudioTotals,
} from '@aidream/db'
import { cdnUrl } from '@aidream/storage/cdn'

import type { RouteSession } from '@/src/auth/types'

export type StudioAssetStatus =
  | 'PENDING'
  | 'PROBING'
  | 'TRANSCODING'
  | 'READY'
  | 'FAILED'

/** 회차 하나가 지금 어떤 상태인지. 목록과 작품 화면이 같은 것을 쓴다. */
export interface StudioEpisodeState {
  readonly id: string
  readonly title: string
  readonly status: EpisodeStatus
  readonly publishAt: string | null
  readonly assetId: string | null
  readonly assetStatus: StudioAssetStatus | null
}

export interface StudioWorkEpisode extends StudioEpisodeState {
  readonly number: number
  readonly season: number
  readonly thumbUrl: string | null
  readonly durationSec: number | null
}

export interface StudioWork {
  readonly id: string
  readonly title: string
  readonly workType: WorkType
  readonly coverUrl: string | null
  readonly isCompleted: boolean
  readonly totalViews: string
  readonly updatedAt: string
  readonly counts: Readonly<Partial<Record<EpisodeStatus, number>>>
  readonly recent: readonly StudioWorkEpisode[]
}

/** 올렸지만 아직 작품이 되지 않은 영상. */
export interface StudioLooseVideo {
  readonly assetId: string
  readonly fileName: string
  readonly status: StudioAssetStatus
  readonly coverUrl: string | null
  readonly durationSec: number | null
  readonly createdAt: string
}

export interface StudioHome {
  readonly totals: StudioTotals
  readonly works: readonly StudioWork[]
  readonly loose: readonly StudioLooseVideo[]
}

function urlOf(key: string | null | undefined): string | null {
  return key === null || key === undefined ? null : cdnUrl(key)
}

export async function getStudioHome(
  session: RouteSession,
): Promise<StudioHome> {
  const [totals, works, media] = await Promise.all([
    getStudioTotals(session.userId),
    listStudioWorkRecords(session.userId),
    listStudioMediaRecords(session.userId),
  ])
  return {
    totals,
    works: works.map(({ posterKey, recent, updatedAt, ...work }) => ({
      ...work,
      coverUrl: urlOf(posterKey ?? recent.at(-1)?.thumbKey),
      updatedAt: updatedAt.toISOString(),
      recent: recent.map(({ thumbKey, publishAt, ...episode }) => ({
        ...episode,
        thumbUrl: urlOf(thumbKey),
        publishAt: publishAt?.toISOString() ?? null,
      })),
    })),
    loose: media.flatMap((asset) =>
      asset.episode === null
        ? [
            {
              assetId: asset.id,
              fileName: asset.fileName,
              status: asset.status,
              coverUrl: urlOf(asset.posterKey),
              durationSec: asset.durationSec,
              createdAt: asset.createdAt.toISOString(),
            },
          ]
        : [],
    ),
  }
}
