'use client'

import type { EpisodeResponse, WorkType } from '@aidream/core'
import { Film } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useMemo, useState, type ReactNode } from 'react'

import { usePolling } from '@/src/components/messages/use-polling'
import type {
  StudioAssetOption,
  StudioEpisodeAnalytics,
} from '@/src/services/studio/get-studio-dashboard'

import { EditEpisodeForm } from './EditEpisodeForm'
import { EpisodeState, isConverting } from './EpisodeState'
import { countLabel, dayLabel, lengthLabel } from './studio-format'
import styles from './works.module.css'

const REFRESH_MS = 5_000
/** 이보다 많으면 제목으로 찾게 해 준다. */
const SEARCH_FROM = 12

interface Row {
  readonly episode: EpisodeResponse
  readonly facts: StudioEpisodeAnalytics
}

/** 회차 목록. 새 회차가 위에 온다 — 손볼 일은 대개 방금 올린 것에 있다. */
export function EpisodeList({
  episodes,
  structure,
  availableAssets = [],
  workType = 'SERIES',
}: {
  readonly episodes: readonly EpisodeResponse[]
  readonly structure: readonly StudioEpisodeAnalytics[]
  readonly availableAssets?: readonly StudioAssetOption[]
  readonly workType?: WorkType
}): ReactNode {
  const router = useRouter()
  const [editingId, setEditingId] = useState<string>()
  const [swapping, setSwapping] = useState(false)
  const [query, setQuery] = useState('')
  const serial = workType === 'SERIES'

  const rows = useMemo<readonly Row[]>(() => {
    const byId = new Map(episodes.map((episode) => [episode.id, episode]))
    return structure
      .flatMap((facts) => {
        const episode = byId.get(facts.id)
        return episode === undefined ? [] : [{ episode, facts }]
      })
      .sort(
        (left, right) =>
          (right.facts.seasonNumber ?? 1) - (left.facts.seasonNumber ?? 1) ||
          right.episode.number - left.episode.number,
      )
  }, [episodes, structure])
  usePolling(
    () => {
      router.refresh()
      return Promise.resolve()
    },
    REFRESH_MS,
    rows.some(({ facts }) => isConverting(facts)),
  )

  const words = query.trim().toLocaleLowerCase('ko-KR')
  const visible = rows.filter(
    ({ episode }) =>
      words === '' ||
      String(episode.number) === words ||
      episode.title.toLocaleLowerCase('ko-KR').includes(words),
  )
  const seasons = [
    ...new Set(visible.map(({ facts }) => facts.seasonNumber ?? 1)),
  ]

  return (
    <div className={styles.episodes}>
      {rows.length < SEARCH_FROM ? null : (
        <label className={styles.search}>
          <span className="sr-only">회차 찾기</span>
          <input
            type="search"
            value={query}
            placeholder="회차나 제목으로 찾기"
            onChange={(event) => {
              setQuery(event.currentTarget.value)
            }}
          />
        </label>
      )}
      {visible.length === 0 ? (
        <p className={styles.nothing}>
          {rows.length === 0 ? '아직 영상이 없어요.' : '맞는 회차가 없어요.'}
        </p>
      ) : null}
      {seasons.map((season) => (
        <section key={season} aria-label={`시즌 ${String(season)}`}>
          {seasons.length > 1 ? <h2>시즌 {season}</h2> : null}
          <ul className={styles.list}>
            {visible
              .filter(({ facts }) => (facts.seasonNumber ?? 1) === season)
              .map(({ episode, facts }) => {
                const editing = editingId === episode.id
                const place = `/studio/series/${episode.seriesId}/episodes/${episode.id}`
                return (
                  <li
                    key={episode.id}
                    id={`episode-${episode.id}`}
                    className={styles.row}
                    data-episode="true"
                  >
                    <span className={styles.cover}>
                      {facts.thumbUrl === null ? (
                        <Film aria-hidden="true" />
                      ) : (
                        <img src={facts.thumbUrl} alt="" loading="lazy" />
                      )}
                      {facts.durationSec === null ? null : (
                        <span>{lengthLabel(facts.durationSec)}</span>
                      )}
                    </span>
                    <div className={styles.main}>
                      <h3>
                        {serial ? <em>{episode.number}화</em> : null}{' '}
                        {episode.title}
                      </h3>
                      <p>
                        {episode.publishedAt === null
                          ? `${dayLabel(episode.createdAt)}에 올림`
                          : `${dayLabel(episode.publishedAt)}에 공개`}
                        {` · 좋아요 ${countLabel(episode.likeCount)} · 댓글 ${countLabel(episode.commentCount)}`}
                      </p>
                    </div>
                    <p className={styles.views}>
                      <strong>{countLabel(episode.viewCount)}</strong> 조회
                    </p>
                    <EpisodeState
                      episode={{ ...episode, assetStatus: facts.assetStatus }}
                    />
                    {episode.status === 'REMOVED' ? null : (
                      <div className={styles.actions}>
                        <button
                          type="button"
                          aria-expanded={editing}
                          disabled={swapping}
                          onClick={() => {
                            setEditingId(editing ? undefined : episode.id)
                          }}
                        >
                          고치기
                          <span className="sr-only">: {episode.title}</span>
                        </button>
                        <Link href={`${place}/subtitles`}>
                          자막<span className="sr-only">: {episode.title}</span>
                        </Link>
                        {episode.status === 'PUBLISHED' ? (
                          <Link href={`/watch/${episode.id}`}>
                            보기
                            <span className="sr-only">: {episode.title}</span>
                          </Link>
                        ) : null}
                      </div>
                    )}
                    {editing ? (
                      <EditEpisodeForm
                        episode={episode}
                        availableAssets={availableAssets}
                        seasonNumber={facts.seasonNumber ?? 1}
                        workType={workType}
                        swapping={swapping}
                        onSwapping={setSwapping}
                        onClose={() => {
                          setEditingId(undefined)
                        }}
                      />
                    ) : null}
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </div>
  )
}
