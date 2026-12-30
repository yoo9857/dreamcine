'use client'

import { Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useMemo, useState, type ReactNode } from 'react'

import { usePolling } from '@/src/components/messages/use-polling'
import type {
  StudioLooseVideo,
  StudioWork,
  StudioWorkEpisode,
} from '@/src/services/studio/get-studio-works'

import { EpisodeState, isConverting } from './EpisodeState'
import { LooseVideoRow } from './LooseVideoRow'
import { countLabel, dayLabel } from './studio-format'
import { VideoCover } from './VideoCover'
import { workTypeLabel } from './work-types'
import styles from './works.module.css'

/** 몇 편 없을 때는 한 편을 크게 보여준다. */
const FEW = 2
/** 이만큼 모이기 전에는 찾기와 거르기가 자리만 차지한다. */
const TOOLS_FROM = 5
const LOOSE_SHOWN = 3
const REFRESH_MS = 5_000

const FILTERS = [
  { value: 'ALL', label: '전체', keep: () => true },
  {
    value: 'SERIES',
    label: '시리즈',
    keep: (work: StudioWork) => work.workType === 'SERIES',
  },
  {
    value: 'SINGLE',
    label: '단편',
    keep: (work: StudioWork) => work.workType !== 'SERIES',
  },
  {
    value: 'PRIVATE',
    label: '비공개',
    keep: (work: StudioWork) => privateCount(work) > 0,
  },
] as const

type Filter = (typeof FILTERS)[number]['value']
type Sort = 'RECENT' | 'VIEWS'

function privateCount(work: StudioWork): number {
  return (work.counts.DRAFT ?? 0) + (work.counts.HIDDEN ?? 0)
}

function episodeCount(work: StudioWork): number {
  return Object.values(work.counts).reduce((sum, count) => sum + count, 0)
}

function manageHref(work: StudioWork): string {
  return `/studio/series/${work.id}`
}

/** 시리즈는 회차가 이어지는 모습 그대로 보여주고, 끝에서 다음 화를 올린다. */
function Episodes({ work }: { readonly work: StudioWork }): ReactNode {
  const last = work.recent.at(-1)
  return (
    <ol className={styles.strip} aria-label={`${work.title} 회차`}>
      {work.recent.map((episode) => (
        <li key={episode.id}>
          <Link
            href={`${manageHref(work)}#episode-${episode.id}`}
            data-off={episode.status !== 'PUBLISHED'}
          >
            {episode.thumbUrl === null ? null : (
              <img src={episode.thumbUrl} alt="" loading="lazy" />
            )}
            <span>
              {episode.number}화<em className="sr-only"> {episode.title}</em>
            </span>
          </Link>
        </li>
      ))}
      {work.isCompleted ? null : (
        <li>
          <Link href={`/upload?series=${work.id}`} className={styles.next}>
            <Plus aria-hidden="true" />
            <span>
              {(last?.number ?? 0) + 1}화
              <em className="sr-only"> 올리기: {work.title}</em>
            </span>
          </Link>
        </li>
      )}
    </ol>
  )
}

function SeriesState({ work }: { readonly work: StudioWork }): ReactNode {
  const open = work.counts.PUBLISHED ?? 0
  const closed = privateCount(work)
  const waiting = work.counts.SCHEDULED ?? 0
  const rest = [
    ...(waiting > 0 ? [`공개 예정 ${String(waiting)}편`] : []),
    ...(closed > 0 ? [`비공개 ${String(closed)}편`] : []),
  ]
  return (
    <div className={styles.state} data-tone={open > 0 ? 'live' : 'off'}>
      <strong>
        {open > 0
          ? `공개 ${String(open)}편`
          : episodeCount(work) === 0
            ? '회차 없음'
            : '비공개'}
      </strong>
      {open === 0 || rest.length === 0 ? null : (
        <small>{rest.join(' · ')}</small>
      )}
    </div>
  )
}

function publicHref(
  work: StudioWork,
  only: StudioWorkEpisode | undefined,
): string | null {
  if ((work.counts.PUBLISHED ?? 0) === 0) return null
  return only === undefined ? `/series/${work.id}` : `/watch/${only.id}`
}

function WorkRow({ work }: { readonly work: StudioWork }): ReactNode {
  const serial = work.workType === 'SERIES'
  const count = episodeCount(work)
  // 한 편짜리는 작품이 곧 영상이다. 목록에서 바로 공개하고 숨긴다.
  const only = !serial && count === 1 ? work.recent[0] : undefined
  const watch = publicHref(work, only)
  return (
    <li className={styles.row}>
      <Link href={manageHref(work)} tabIndex={-1} aria-hidden="true">
        <VideoCover
          url={work.coverUrl}
          durationSec={only?.durationSec ?? null}
        />
      </Link>
      <div className={styles.main}>
        <h2>
          <Link href={manageHref(work)}>{work.title}</Link>
        </h2>
        <p>
          {workTypeLabel(work.workType)}
          {only === undefined
            ? ` · ${serial ? `총 ${String(count)}화` : `영상 ${String(count)}개`}`
            : ''}
          {work.isCompleted ? ' · 완결' : ''} · {dayLabel(work.updatedAt)}
        </p>
      </div>
      {serial ? <Episodes work={work} /> : null}
      <p className={styles.views}>
        <strong>{countLabel(work.totalViews)}</strong> 조회
      </p>
      {only === undefined ? (
        <SeriesState work={work} />
      ) : (
        <EpisodeState episode={only} />
      )}
      <div className={styles.actions}>
        <Link href={manageHref(work)}>
          {only === undefined ? '회차 관리' : '고치기'}
          <span className="sr-only">: {work.title}</span>
        </Link>
        {watch === null ? null : (
          <Link href={watch}>
            보기<span className="sr-only">: {work.title}</span>
          </Link>
        )}
      </div>
    </li>
  )
}

/** 스튜디오 첫 화면. 내 작품 전부를 한 목록으로 보고, 그 자리에서 다룬다. */
export function StudioWorks({
  works,
  loose,
}: {
  readonly works: readonly StudioWork[]
  readonly loose: readonly StudioLooseVideo[]
}): ReactNode {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('ALL')
  const [sort, setSort] = useState<Sort>('RECENT')

  const converting =
    loose.some((video) => isConverting({ assetStatus: video.status })) ||
    works.some((work) => work.recent.some(isConverting))
  usePolling(
    () => {
      router.refresh()
      return Promise.resolve()
    },
    REFRESH_MS,
    converting,
  )

  const visible = useMemo(() => {
    const words = query.trim().toLocaleLowerCase('ko-KR')
    const keep = FILTERS.find((item) => item.value === filter)?.keep
    const found = works.filter(
      (work) =>
        (keep === undefined || keep(work)) &&
        (words === '' ||
          work.title.toLocaleLowerCase('ko-KR').includes(words) ||
          work.recent.some((episode) =>
            episode.title.toLocaleLowerCase('ko-KR').includes(words),
          )),
    )
    return sort === 'RECENT'
      ? found
      : [...found].sort((left, right) =>
          Number(BigInt(right.totalViews) - BigInt(left.totalViews)),
        )
  }, [filter, query, sort, works])

  const plain = filter === 'ALL' && query.trim() === ''
  return (
    <>
      {works.length < TOOLS_FROM ? null : (
        <div className={styles.tools}>
          <div role="group" aria-label="작품 거르기">
            {FILTERS.map((item) => {
              const count = works.filter(item.keep).length
              return count === 0 ? null : (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={filter === item.value}
                  onClick={() => {
                    setFilter(item.value)
                  }}
                >
                  {item.label} <span>{count}</span>
                </button>
              )
            })}
          </div>
          <label className={styles.search}>
            <Search aria-hidden="true" />
            <span className="sr-only">내 작품 찾기</span>
            <input
              type="search"
              value={query}
              placeholder="제목으로 찾기"
              onChange={(event) => {
                setQuery(event.currentTarget.value)
              }}
            />
          </label>
          <select
            aria-label="정렬"
            value={sort}
            onChange={(event) => {
              setSort(event.currentTarget.value as Sort)
            }}
          >
            <option value="RECENT">최근순</option>
            <option value="VIEWS">조회순</option>
          </select>
        </div>
      )}
      <ul className={styles.list} data-few={works.length <= FEW}>
        {plain
          ? loose
              .slice(0, LOOSE_SHOWN)
              .map((video) => (
                <LooseVideoRow key={video.assetId} video={video} />
              ))
          : null}
        {visible.map((work) => (
          <WorkRow key={work.id} work={work} />
        ))}
      </ul>
      {visible.length === 0 && works.length > 0 ? (
        <p className={styles.nothing}>맞는 작품이 없어요.</p>
      ) : null}
      {plain && loose.length > LOOSE_SHOWN ? (
        <p className={styles.nothing}>
          <Link href="/studio/upload">
            올리다 만 영상 {loose.length}개 모두 보기
          </Link>
        </p>
      ) : null}
    </>
  )
}
