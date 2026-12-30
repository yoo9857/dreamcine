'use client'

import type { WorkType } from '@aidream/core'
import Link from 'next/link'
import React, { useMemo, useState, type ReactNode } from 'react'

import type {
  StudioEpisodeAnalytics,
  StudioSeriesAnalytics,
} from '@/src/services/studio/get-studio-dashboard'

import { percent } from './percent'
import { countLabel } from './studio-format'
import styles from './works.module.css'

type Sort = 'EPISODE' | 'VIEWS' | 'WATCH' | 'ENGAGEMENT'

function reactions(item: {
  readonly likeCount: number
  readonly commentCount: number
  readonly shareCount: number
}): number {
  return item.likeCount + item.commentCount + item.shareCount
}

function views(episode: StudioEpisodeAnalytics): number {
  return Number(BigInt(episode.viewCount))
}

function engagement(episode: StudioEpisodeAnalytics): number {
  const count = views(episode)
  return count === 0 ? 0 : reactions(episode) / count
}

const COMPARE: Readonly<
  Record<
    Sort,
    (left: StudioEpisodeAnalytics, right: StudioEpisodeAnalytics) => number
  >
> = {
  EPISODE: (left, right) =>
    (left.seasonNumber ?? 1) - (right.seasonNumber ?? 1) ||
    left.number - right.number,
  VIEWS: (left, right) => views(right) - views(left),
  WATCH: (left, right) => right.avgWatchSec - left.avgWatchSec,
  ENGAGEMENT: (left, right) => engagement(right) - engagement(left),
}

/** 작품의 숫자. 위는 전부 더한 것, 아래는 회차끼리 견준 것이다. */
export function SeriesPerformancePanel({
  analytics,
  workType = 'SERIES',
}: {
  readonly analytics: StudioSeriesAnalytics
  readonly workType?: WorkType
}): ReactNode {
  const [sort, setSort] = useState<Sort>('EPISODE')
  const { totals } = analytics
  const serial = workType === 'SERIES'
  const seasons = new Set(
    analytics.episodes.map((episode) => episode.seasonNumber ?? 1),
  ).size
  const episodes = useMemo(
    () => [...analytics.episodes].sort(COMPARE[sort]),
    [analytics.episodes, sort],
  )
  const hours = Number(BigInt(totals.watchSeconds)) / 3600

  return (
    <div className={styles.performance}>
      <dl>
        <div>
          <dt>조회</dt>
          <dd>{countLabel(totals.views)}</dd>
        </div>
        <div>
          <dt>본 시간</dt>
          <dd>
            {hours.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}시간
          </dd>
        </div>
        <div>
          <dt>좋아요 · 댓글 · 공유</dt>
          <dd>{countLabel(totals.likes + totals.comments + totals.shares)}</dd>
        </div>
        <div>
          <dt>끝까지 본 사람</dt>
          <dd>{percent(totals.completedViewers, totals.uniqueViewers)}</dd>
        </div>
      </dl>
      {episodes.length === 0 ? (
        <p className={styles.nothing}>영상을 공개하면 이곳에 숫자가 쌓여요.</p>
      ) : (
        <>
          <div className={styles.scroll}>
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    {episodes.length < 2 ? (
                      '영상'
                    ) : (
                      <select
                        aria-label="정렬"
                        value={sort}
                        onChange={(event) => {
                          setSort(event.currentTarget.value as Sort)
                        }}
                      >
                        <option value="EPISODE">
                          {serial ? '회차 순서' : '올린 순서'}
                        </option>
                        <option value="VIEWS">조회 많은 순</option>
                        <option value="WATCH">오래 본 순</option>
                        <option value="ENGAGEMENT">반응 좋은 순</option>
                      </select>
                    )}
                  </th>
                  <th scope="col">노출</th>
                  <th scope="col">조회</th>
                  <th scope="col">평균 시청</th>
                  <th scope="col">반응</th>
                  <th scope="col">끝까지</th>
                </tr>
              </thead>
              <tbody>
                {episodes.map((episode) => (
                  <tr key={episode.id}>
                    <th scope="row">
                      <Link
                        href={`/studio/series/${analytics.series.id}/episodes/${episode.id}`}
                      >
                        <span className={styles.cover}>
                          {episode.thumbUrl === null ? null : (
                            <img src={episode.thumbUrl} alt="" loading="lazy" />
                          )}
                        </span>
                        <span>
                          {serial ? (
                            <em>
                              {seasons > 1
                                ? `시즌 ${String(episode.seasonNumber ?? 1)} `
                                : ''}
                              {episode.number}화{' '}
                            </em>
                          ) : null}
                          {episode.title}
                        </span>
                      </Link>
                    </th>
                    <td>{countLabel(episode.impressionCount)}</td>
                    <td>
                      {countLabel(episode.viewCount)}
                      <small>
                        본 비율{' '}
                        {percent(
                          views(episode),
                          Number(BigInt(episode.impressionCount)),
                        )}
                      </small>
                    </td>
                    <td>
                      {episode.avgWatchSec}초
                      <small>
                        {episode.durationSec === null
                          ? '—'
                          : `전체의 ${percent(episode.avgWatchSec, episode.durationSec)}`}
                      </small>
                    </td>
                    <td>
                      {percent(reactions(episode), views(episode))}
                      <small>
                        좋아요 {countLabel(episode.likeCount)} · 댓글{' '}
                        {countLabel(episode.commentCount)}
                      </small>
                    </td>
                    <td>
                      {percent(episode.completedViewers, episode.uniqueViewers)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>끝까지 본 비율은 로그인하고 본 사람만 세요.</p>
        </>
      )}
    </div>
  )
}
