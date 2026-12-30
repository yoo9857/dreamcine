import { Film, Play } from 'lucide-react'
import type { WorkType } from '@aidream/core'
import Link from 'next/link'
import React, { type ReactNode } from 'react'

import {
  creatorWorkKind,
  type CreatorWork,
  type CreatorWorkKind,
} from '@/src/services/user/get-creator-works'

const COMPACT = new Intl.NumberFormat('ko-KR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

/** 1.2만, 3,400 처럼 한국어 단위로 줄인다. 조회수는 문자열(BigInt)로 온다. */
export function compact(value: number | string): string {
  const number = typeof value === 'string' ? Number(value) : value
  return Number.isFinite(number) ? COMPACT.format(number) : '0'
}

function lengthLabel(seconds: number): string {
  const rest = String(seconds % 60).padStart(2, '0')
  const minutes = Math.floor(seconds / 60)
  return minutes < 60
    ? `${String(minutes)}:${rest}`
    : `${String(Math.floor(minutes / 60))}:${String(minutes % 60).padStart(2, '0')}:${rest}`
}

export interface CreatorWorkItem extends CreatorWork {
  /** 제휴 작품은 주소와 한 줄 설명을 따로 갖고 온다. */
  readonly override?:
    | { readonly href: string; readonly meta: string }
    | undefined
}

const SECTIONS: readonly {
  readonly kind: CreatorWorkKind
  readonly label: string
}[] = [
  { kind: 'SERIES', label: '시리즈' },
  { kind: 'SINGLE', label: '단편' },
  { kind: 'SHORT', label: '숏폼' },
]

/** 갈래 이름이 이미 위에 있으므로 단편의 형식만 짧게 적는다. */
const SINGLE_LABEL: Readonly<Record<WorkType, string>> = {
  SERIES: '시리즈',
  FILM: '영화',
  SHORT_FORM: '숏폼',
  COMMERCIAL: '광고',
  MUSIC_VIDEO: '뮤직비디오',
  OTHER: '기타',
}

function metaOf(work: CreatorWorkItem): string {
  if (work.override !== undefined) return work.override.meta
  const views =
    Number(work.series.totalViews) > 0
      ? [`조회 ${compact(work.series.totalViews)}`]
      : []
  const kind = creatorWorkKind(work.series)
  if (kind === 'SHORT') return views.join('')
  return kind === 'SERIES'
    ? [
        `총 ${String(work.episodeCount)}화`,
        work.series.isCompleted ? '완결' : '연재 중',
        ...views,
      ].join(' · ')
    : [SINGLE_LABEL[work.series.workType], ...views].join(' · ')
}

/** 시리즈는 작품 페이지로, 한 편짜리는 바로 재생으로 간다. */
function hrefOf(work: CreatorWorkItem): string {
  if (work.override !== undefined) return work.override.href
  const page = `/series/${work.series.id}`
  return creatorWorkKind(work.series) === 'SERIES'
    ? page
    : (work.playHref ?? page)
}

function Cover({
  work,
  eager,
}: {
  readonly work: CreatorWork
  readonly eager: boolean
}): ReactNode {
  return (
    <span className="cp-cover">
      {work.posterUrl === null ? (
        <Film aria-hidden="true" />
      ) : (
        <img
          src={work.posterUrl}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
        />
      )}
      {creatorWorkKind(work.series) === 'SERIES' ||
      work.durationSec === null ? null : (
        <span className="cp-length">{lengthLabel(work.durationSec)}</span>
      )}
      <span className="cp-play" aria-hidden="true">
        <Play fill="currentColor" />
      </span>
    </span>
  )
}

/** 시리즈, 그리고 하나뿐인 단편. 글과 회차까지 크게 보여준다. */
function WideWork({
  work,
  eager,
}: {
  readonly work: CreatorWorkItem
  readonly eager: boolean
}): ReactNode {
  const href = hrefOf(work)
  const series = creatorWorkKind(work.series) === 'SERIES'
  // 시즌이 여럿이면 1화가 두 번 나온다. 그때만 시즌을 붙인다.
  const seasons = work.recent.some((episode) => episode.seasonNumber > 1)
  return (
    <li className="cp-wide">
      <Link href={href} tabIndex={-1} aria-hidden="true">
        <Cover work={work} eager={eager} />
      </Link>
      <div>
        <h3>
          <Link href={href}>{work.series.title}</Link>
        </h3>
        <p className="cp-meta">{metaOf(work)}</p>
        {work.series.synopsis === null ? null : (
          <p className="cp-synopsis">{work.series.synopsis}</p>
        )}
        {series && work.recent.length > 1 ? (
          <ol
            className="cp-strip"
            aria-label={`${work.series.title} 최근 회차`}
          >
            {work.recent.map((episode) => (
              <li key={episode.href}>
                <Link href={episode.href}>
                  {episode.thumbUrl === null ? null : (
                    <img src={episode.thumbUrl} alt="" loading="lazy" />
                  )}
                  <span>
                    {seasons ? `시즌${String(episode.seasonNumber)} ` : ''}
                    {episode.number}화
                    <em className="sr-only"> {episode.title}</em>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : null}
        {work.playHref === null ? null : (
          <Link href={work.playHref} className="cp-start">
            <Play aria-hidden="true" fill="currentColor" />
            {series ? '처음부터 보기' : '재생하기'}
            <span className="sr-only">: {work.series.title}</span>
          </Link>
        )}
      </div>
    </li>
  )
}

function CardWork({
  work,
  eager,
}: {
  readonly work: CreatorWorkItem
  readonly eager: boolean
}): ReactNode {
  return (
    <li>
      <Link href={hrefOf(work)} className="cp-card">
        <Cover work={work} eager={eager} />
        <strong>{work.series.title}</strong>
        <small>{metaOf(work)}</small>
      </Link>
    </li>
  )
}

/** 이보다 많으면 시리즈도 카드로 줄여서 훑어보기 쉽게 한다. */
const WIDE_MAX = 3

/**
 * 작가의 작품. 이어서 보는 시리즈와 한 편으로 끝나는 단편은 보는 방법이
 * 다르므로 나눠서 보여준다. 많이 본 갈래가 먼저 온다.
 */
export function CreatorWorks({
  works,
}: {
  readonly works: readonly CreatorWorkItem[]
}): ReactNode {
  const sections = SECTIONS.map(({ kind, label }) => {
    const items = works.filter((work) => creatorWorkKind(work.series) === kind)
    const views = items.reduce(
      (sum, work) => sum + Number(work.series.totalViews),
      0,
    )
    return { kind, label, items, views }
  })
    .filter((section) => section.items.length > 0)
    .sort((left, right) => right.views - left.views)

  return sections.map(({ kind, label, items }, order) => {
    const wide =
      kind === 'SERIES'
        ? items.length <= WIDE_MAX
        : kind === 'SINGLE' && items.length === 1
    const Work = wide ? WideWork : CardWork
    const id = `cp-${kind.toLowerCase()}`
    return (
      <section key={kind} className="cp-section" aria-labelledby={id}>
        <h2 id={id}>
          {label} <span>{items.length}</span>
        </h2>
        <ul
          className={wide ? 'cp-wides' : 'cp-grid'}
          data-kind={kind}
          data-count={Math.min(items.length, 7)}
        >
          {items.map((work, index) => (
            <Work
              key={work.series.id}
              work={work}
              eager={order === 0 && index < 4}
            />
          ))}
        </ul>
      </section>
    )
  })
}
