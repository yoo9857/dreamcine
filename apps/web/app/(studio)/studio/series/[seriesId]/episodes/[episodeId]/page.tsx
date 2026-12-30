import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { requireCapability } from '@/src/auth/server-session'
import { percent } from '@/src/components/studio/percent'
import { countLabel } from '@/src/components/studio/studio-format'
import styles from '@/src/components/studio/works.module.css'
import { getStudioSeriesAnalytics } from '@/src/services/studio/get-studio-dashboard'

export const metadata: Metadata = { title: '회차 분석 · ILOG' }

export default async function StudioEpisodeAnalyticsPage({
  params,
}: {
  readonly params: Promise<{ seriesId: string; episodeId: string }>
}): Promise<ReactNode> {
  const { seriesId, episodeId } = await params
  const session = await requireCapability(
    'series.create',
    `/studio/series/${seriesId}/episodes/${episodeId}`,
  )
  const analytics = await getStudioSeriesAnalytics(session, seriesId)
  const episode = analytics?.episodes.find((item) => item.id === episodeId)
  if (analytics === null || episode === undefined) notFound()

  const views = Number(BigInt(episode.viewCount))
  const impressions = Number(BigInt(episode.impressionCount))
  const reactions =
    episode.likeCount + episode.commentCount + episode.shareCount
  const hours = (views * episode.avgWatchSec) / 3600
  const groups: readonly {
    readonly title: string
    readonly rows: readonly (readonly [string, string])[]
  }[] = [
    {
      title: '얼마나 봤나',
      rows: [
        ['노출', countLabel(impressions)],
        ['노출되고 본 비율', percent(views, impressions)],
        ['평균 시청', `${String(episode.avgWatchSec)}초`],
        [
          '영상 전체에서',
          episode.durationSec === null
            ? '—'
            : percent(episode.avgWatchSec, episode.durationSec),
        ],
        [
          '끝까지 본 사람',
          percent(episode.completedViewers, episode.uniqueViewers),
        ],
      ],
    },
    {
      title: '어떤 반응이 왔나',
      rows: [
        ['좋아요', countLabel(episode.likeCount)],
        ['댓글', countLabel(episode.commentCount)],
        ['공유', countLabel(episode.shareCount)],
      ],
    },
  ]

  return (
    <main className={styles.page}>
      <Link
        href={`/studio/series/${seriesId}?tab=stats`}
        className={styles.back}
      >
        <ArrowLeft aria-hidden="true" /> {analytics.series.title}
      </Link>
      <header className={styles.header}>
        <h1>{episode.title}</h1>
      </header>
      <div className={styles.performance}>
        <dl>
          <div>
            <dt>조회</dt>
            <dd>{countLabel(episode.viewCount)}</dd>
          </div>
          <div>
            <dt>본 시간</dt>
            <dd>
              {hours.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}시간
            </dd>
          </div>
          <div>
            <dt>본 사람</dt>
            <dd>{countLabel(episode.uniqueViewers)}</dd>
          </div>
          <div>
            <dt>반응</dt>
            <dd>{percent(reactions, views)}</dd>
          </div>
        </dl>
        <div className={styles.groups}>
          {groups.map((group) => (
            <section key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.rows.map(([label, value]) => (
                  <li key={label}>
                    {label} <strong>{value}</strong>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p>본 사람과 끝까지 본 비율은 로그인하고 본 사람만 세요.</p>
      </div>
    </main>
  )
}
