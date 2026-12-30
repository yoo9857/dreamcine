import { isShortFormFormat, type SeriesResponse } from '@aidream/core'
import { listSeriesOpenings, type SeriesOpeningEpisode } from '@aidream/db'
import { cdnUrl } from '@aidream/storage/cdn'

import { getProfileSeries } from './get-profile-series'

export interface CreatorWorkEpisode {
  readonly seasonNumber: number
  readonly number: number
  readonly title: string
  readonly href: string
  readonly thumbUrl: string | null
}

/** 작가 페이지의 작품 하나. */
export interface CreatorWork {
  readonly series: SeriesResponse
  readonly posterUrl: string | null
  /** 바로 재생하는 주소. 지금 볼 수 있는 회차가 없으면 null. */
  readonly playHref: string | null
  readonly durationSec: number | null
  readonly episodeCount: number
  readonly recent: readonly CreatorWorkEpisode[]
}

export type CreatorWorkKind = 'SERIES' | 'SINGLE' | 'SHORT'

export function creatorWorkKind(series: SeriesResponse): CreatorWorkKind {
  if (series.workType === 'SERIES') return 'SERIES'
  return isShortFormFormat(series) ? 'SHORT' : 'SINGLE'
}

function urlOf(key: string | null): string | null {
  return key === null ? null : cdnUrl(key)
}

function toEpisode(episode: SeriesOpeningEpisode): CreatorWorkEpisode {
  return {
    seasonNumber: episode.seasonNumber,
    number: episode.number,
    title: episode.title,
    href: `/watch/${encodeURIComponent(episode.id)}`,
    thumbUrl: urlOf(episode.thumbKey),
  }
}

export async function getCreatorWorks(
  handle: string,
): Promise<readonly CreatorWork[]> {
  const list = await getProfileSeries(handle)
  // 못 구해도 작품은 보여준다. 누르면 작품 페이지로 간다.
  const openings = await listSeriesOpenings(list.map((item) => item.id)).catch(
    () => null,
  )
  return list.map((series) => {
    const opening = openings?.get(series.id)
    return {
      series,
      posterUrl:
        series.posterUrl ?? urlOf(opening?.recent.at(-1)?.thumbKey ?? null),
      playHref: opening === undefined ? null : toEpisode(opening.first).href,
      durationSec: opening?.first.durationSec ?? null,
      episodeCount: opening?.episodeCount ?? series.episodeCount,
      recent: opening?.recent.map(toEpisode) ?? [],
    }
  })
}
