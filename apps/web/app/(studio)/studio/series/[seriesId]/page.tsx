import { ArrowLeft, Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { requireCapability } from '@/src/auth/server-session'
import { EpisodeCreateWorkspace } from '@/src/components/studio/EpisodeCreateWorkspace'
import { EpisodeList } from '@/src/components/studio/EpisodeList'
import { EpisodeState } from '@/src/components/studio/EpisodeState'
import { SeriesPerformancePanel } from '@/src/components/studio/SeriesPerformancePanel'
import { SeriesPosterUploader } from '@/src/components/studio/SeriesPosterUploader'
import { countLabel } from '@/src/components/studio/studio-format'
import { workTypeLabel } from '@/src/components/studio/work-types'
import { WorkForm } from '@/src/components/studio/WorkForm'
import styles from '@/src/components/studio/works.module.css'
import { getStudioSeries } from '@/src/services/series/get-studio-series'
import {
  getAvailableStudioAssets,
  getStudioSeriesAnalytics,
} from '@/src/services/studio/get-studio-dashboard'

export const metadata: Metadata = { title: '작품 관리 · ILOG' }

type Tab = 'episodes' | 'stats' | 'settings'

export default async function StudioSeriesPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ seriesId: string }>
  readonly searchParams: Promise<{ tab?: string | string[] }>
}): Promise<ReactNode> {
  const { seriesId } = await params
  const { tab: asked } = await searchParams
  const place = `/studio/series/${seriesId}`
  const session = await requireCapability('episode.create', place)
  const [detail, availableAssets, analytics] = await Promise.all([
    getStudioSeries(session, seriesId).catch(() => null),
    getAvailableStudioAssets(session),
    getStudioSeriesAnalytics(session, seriesId),
  ])
  if (detail === null || analytics === null) notFound()

  const { episodes, series } = detail
  const serial = series.workType === 'SERIES'
  // 한 편짜리는 작품이 곧 영상이다. 회차 목록 없이 바로 고친다.
  const only = !serial && episodes.length === 1 ? episodes[0] : undefined
  const tabs: readonly { readonly value: Tab; readonly label: string }[] =
    only === undefined
      ? [
          { value: 'episodes', label: serial ? '회차' : '영상' },
          { value: 'stats', label: '분석' },
          { value: 'settings', label: '작품 정보' },
        ]
      : [
          { value: 'settings', label: '작품 정보' },
          { value: 'stats', label: '분석' },
        ]
  const tab =
    tabs.find((item) => item.value === asked)?.value ??
    (only === undefined ? 'episodes' : 'settings')
  const latest = analytics.episodes.at(-1)
  const open = episodes.some((episode) => episode.status === 'PUBLISHED')

  return (
    <main className={styles.page}>
      <Link href="/studio" className={styles.back}>
        <ArrowLeft aria-hidden="true" /> 내 작품
      </Link>
      <header className={styles.header}>
        <div>
          <h1>{series.title}</h1>
          <p>
            {workTypeLabel(series.workType)}
            {only === undefined
              ? ` · ${serial ? `총 ${String(episodes.length)}화` : `영상 ${String(episodes.length)}개`}`
              : ''}
            {series.isCompleted ? ' · 완결' : ''} · 조회{' '}
            {countLabel(series.totalViews)}
          </p>
        </div>
        <div className={styles.headerActions}>
          {open ? (
            <Link
              href={
                only === undefined ? `/series/${seriesId}` : `/watch/${only.id}`
              }
            >
              공개 페이지 보기
            </Link>
          ) : null}
          {serial ? (
            <Link href={`/upload?series=${seriesId}`} data-main="true">
              <Plus aria-hidden="true" /> {(latest?.number ?? 0) + 1}화 올리기
            </Link>
          ) : only === undefined ? (
            <EpisodeCreateWorkspace
              seriesId={seriesId}
              availableAssets={availableAssets}
              workType={series.workType}
            />
          ) : null}
        </div>
      </header>

      <nav className={styles.tabs} aria-label="작품 화면">
        {tabs.map((item) => (
          <Link
            key={item.value}
            href={`${place}?tab=${item.value}`}
            scroll={false}
            aria-current={item.value === tab ? 'page' : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {tab === 'episodes' ? (
        <EpisodeList
          episodes={episodes}
          structure={analytics.episodes}
          availableAssets={availableAssets}
          workType={series.workType}
        />
      ) : tab === 'stats' ? (
        <SeriesPerformancePanel
          analytics={analytics}
          workType={series.workType}
        />
      ) : (
        <div className={styles.about}>
          <div>
            <SeriesPosterUploader
              seriesId={seriesId}
              episodeId={only?.assetId === null ? undefined : only?.id}
              workType={series.workType}
              {...(series.posterUrl === undefined
                ? {}
                : { posterUrl: series.posterUrl })}
            />
            {only === undefined ? null : (
              <>
                <EpisodeState
                  episode={{
                    ...only,
                    assetStatus: latest?.assetStatus ?? null,
                  }}
                />
                <Link href={`${place}/episodes/${only.id}/subtitles`}>
                  자막 만들기
                </Link>
                <EpisodeCreateWorkspace
                  seriesId={seriesId}
                  availableAssets={availableAssets}
                  workType={series.workType}
                />
              </>
            )}
          </div>
          <WorkForm
            series={series}
            only={only}
            availableAssets={availableAssets}
          />
        </div>
      )}
    </main>
  )
}
