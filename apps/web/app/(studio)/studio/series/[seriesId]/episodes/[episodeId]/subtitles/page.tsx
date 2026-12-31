import { masterUrl, thumbUrl } from '@aidream/storage/cdn'
import { AppError } from '@aidream/core'
import { findEpisodeById } from '@aidream/db'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { requireCapability } from '@/src/auth/server-session'
import { readPlace } from '@/src/components/subtitle/subtitle-place'
import { SubtitleFrame } from '@/src/components/subtitle/SubtitleFrame'
import { SubtitleStudio } from '@/src/components/subtitle/SubtitleStudio'
import { getSubtitleOverview } from '@/src/services/subtitle/get-subtitle-overview'
import {
  ownedSubtitleEpisode,
  readyAsset,
} from '@/src/services/subtitle/subtitle-access'

import '@/src/components/creator/creator-fonts.css'
import '@/src/styles/player.css'

export default async function StudioEpisodeSubtitlePage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ seriesId: string; episodeId: string }>
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>
}): Promise<ReactNode> {
  const { seriesId, episodeId } = await params
  const query = Object.entries(await searchParams).flatMap(([name, value]) =>
    typeof value === 'string' ? [[name, value]] : [],
  )
  const session = await requireCapability(
    'series.create',
    `/studio/series/${seriesId}/episodes/${episodeId}/subtitles`,
  )
  const [episode, owned] = await Promise.all([
    findEpisodeById(episodeId),
    ownedSubtitleEpisode(session, episodeId).catch((error: unknown) => {
      if (error instanceof AppError && error.code.startsWith('E_DB_'))
        throw error
      return null
    }),
  ])
  if (episode?.seriesId !== seriesId || owned === null) notFound()
  const ready = owned.asset?.status === 'READY'
  const overview = await getSubtitleOverview(session, episodeId)

  const backHref = `/studio/series/${seriesId}#episodes`

  return (
    <main>
      {ready ? (
        <SubtitleStudio
          title={episode.title}
          backHref={backHref}
          episodeId={episodeId}
          initial={overview}
          initialPlace={readPlace(new URLSearchParams(query).toString())}
          media={mediaOf(readyAsset(owned))}
        />
      ) : (
        <SubtitleFrame title={episode.title} backHref={backHref}>
          <section className="studio-subtitle-ask">
            <h2>영상을 준비하고 있습니다</h2>
            <p>
              {overview.job === null
                ? '변환이 끝나면 이곳에서 자막을 만들 수 있습니다.'
                : '변환이 끝나면 한국어 자막을 만들고, 완성되면 알림을 보냅니다.'}
            </p>
          </section>
        </SubtitleFrame>
      )}
    </main>
  )
}

function mediaOf(asset: {
  readonly id: string
  readonly durationSec: number
}): {
  readonly masterUrl: string
  readonly posterUrl: string
  readonly durationSec: number
} {
  return {
    masterUrl: masterUrl(asset.id),
    posterUrl: thumbUrl(asset.id),
    durationSec: asset.durationSec,
  }
}
