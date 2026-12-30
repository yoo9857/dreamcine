import { masterUrl, thumbUrl } from '@aidream/storage/cdn'
import { AppError } from '@aidream/core'
import { findEpisodeById } from '@aidream/db'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { requireCapability } from '@/src/auth/server-session'
import { SubtitleStudio } from '@/src/components/subtitle/SubtitleStudio'
import { getSubtitleOverview } from '@/src/services/subtitle/get-subtitle-overview'
import {
  ownedSubtitleEpisode,
  readyAsset,
} from '@/src/services/subtitle/subtitle-access'

import '@/src/styles/player.css'

export default async function StudioEpisodeSubtitlePage({
  params,
}: {
  readonly params: Promise<{ seriesId: string; episodeId: string }>
}): Promise<ReactNode> {
  const { seriesId, episodeId } = await params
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

  return (
    <main className="studio-subtitle-page">
      <Link
        href={`/studio/series/${seriesId}#episodes`}
        className="studio-back-link"
      >
        <ArrowLeft aria-hidden="true" /> 콘텐츠 목록으로 돌아가기
      </Link>
      <header className="studio-page-header">
        <div>
          <h1>자막</h1>
          <p>{episode.title}</p>
        </div>
      </header>
      {ready ? (
        <SubtitleStudio
          episodeId={episodeId}
          initial={overview}
          media={mediaOf(readyAsset(owned))}
        />
      ) : (
        <section className="studio-subtitle-panel">
          <h2>영상 준비가 먼저입니다</h2>
          <p>영상 연결과 변환이 끝나면 이곳에서 자막을 만들 수 있습니다.</p>
        </section>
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
