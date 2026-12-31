'use client'

import type { FeedItem } from '@aidream/core'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { HIGGSFIELD_FILMS, higgsfieldWatchPath } from '@/src/content/higgsfield'

import {
  browseShelves,
  clock,
  runningTime,
  type StoryCard,
} from './browse-lineup'
import { DiscoveryBackdrop } from './DiscoveryBackdrop'
import styles from './story-shelves.module.css'

/** 지나가는 마우스에는 영상을 부르지 않는다. */
const PREVIEW_DELAY = 550

function Story({
  card,
  rank,
  sizes,
}: {
  readonly card: StoryCard
  readonly rank?: number
  readonly sizes: string
}): ReactNode {
  const [preview, setPreview] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
    },
    [],
  )
  return (
    <Link
      href={card.href}
      aria-label={`${card.title} 보기`}
      className={styles.story}
      data-vertical={card.vertical || undefined}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse' || card.previewId === null) return
        timer.current = window.setTimeout(() => {
          setPreview(true)
        }, PREVIEW_DELAY)
      }}
      onPointerLeave={() => {
        window.clearTimeout(timer.current)
        setPreview(false)
      }}
    >
      <span className={styles.visual}>
        {card.imageUrl === null ? (
          <span className={styles.noImage}>{card.title}</span>
        ) : (
          <Image
            src={card.imageUrl}
            alt=""
            fill
            unoptimized={card.imageUrl.startsWith('http')}
            sizes={sizes}
          />
        )}
        {preview && card.previewId !== null ? (
          <DiscoveryBackdrop episodeId={card.previewId} />
        ) : null}
        {card.durationSec === null ? null : (
          <small className={styles.clock}>{clock(card.durationSec)}</small>
        )}
      </span>
      <span className={styles.caption}>
        {rank === undefined ? null : (
          <strong className={styles.rank}>{rank}</strong>
        )}
        <span className={styles.words}>
          <strong>{card.title}</strong>
          <small>
            {card.seriesTitle === null ? '' : `${card.seriesTitle} · `}
            {card.creator}
            {card.views === null ? null : (
              <>
                {' · '}
                <span>조회 {card.views}</span>
              </>
            )}
          </small>
        </span>
      </span>
    </Link>
  )
}

function ShelfHead({
  id,
  title,
  href,
  children,
}: {
  readonly id: string
  readonly title: string
  readonly href: string
  readonly children?: ReactNode
}): ReactNode {
  return (
    <header className={styles.head}>
      <h2 id={`shelf-${id}`}>{title}</h2>
      <div className={styles.tools}>
        <Link href={href} aria-label={`${title} 모두 보기`}>
          모두 보기
        </Link>
        {children}
      </div>
    </header>
  )
}

/**
 * 가로 작품과 세로 작품을 같은 높이로 한 줄에 세운다. 넘치는 줄은 화면 오른쪽
 * 끝까지 이어지고, 머리글의 화살표로 넘긴다.
 */
function StoryRail({
  id,
  title,
  href,
  cards,
  ranked = false,
  tall = false,
}: {
  readonly id: string
  readonly title: string
  readonly href: string
  readonly cards: readonly StoryCard[]
  readonly ranked?: boolean
  readonly tall?: boolean
}): ReactNode {
  const trackRef = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ previous: false, next: false })

  const measure = useCallback(() => {
    const track = trackRef.current
    if (track === null) return
    const previous = track.scrollLeft > 4
    const next = track.scrollLeft + track.clientWidth < track.scrollWidth - 4
    setEdges((current) =>
      current.previous === previous && current.next === next
        ? current
        : { previous, next },
    )
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (track === null) return
    measure()
    track.addEventListener('scroll', measure, { passive: true })
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(track)
    return () => {
      track.removeEventListener('scroll', measure)
      observer?.disconnect()
    }
  }, [measure])

  function move(direction: -1 | 1): void {
    const track = trackRef.current
    if (track === null) return
    track.scrollBy({
      left: direction * Math.max(track.clientWidth * 0.72, 240),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }

  return (
    <section className={styles.shelf} aria-labelledby={`shelf-${id}`}>
      <ShelfHead id={id} title={title} href={href}>
        {edges.previous || edges.next ? (
          <span className={styles.arrows}>
            <button
              type="button"
              aria-label={`${title} 이전 작품`}
              aria-controls={`shelf-track-${id}`}
              disabled={!edges.previous}
              onClick={() => {
                move(-1)
              }}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`${title} 다음 작품`}
              aria-controls={`shelf-track-${id}`}
              disabled={!edges.next}
              onClick={() => {
                move(1)
              }}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </span>
        ) : null}
      </ShelfHead>
      <ul
        className={styles.track}
        data-tall={tall || undefined}
        ref={trackRef}
        id={`shelf-track-${id}`}
      >
        {cards.map((card, index) => (
          <li key={card.id}>
            <Story
              card={card}
              {...(ranked ? { rank: index + 1 } : {})}
              sizes={
                card.vertical
                  ? '(max-width: 767px) 40vw, 14vw'
                  : '(max-width: 767px) 80vw, 30vw'
              }
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

function LongForm({
  cards,
}: {
  readonly cards: readonly StoryCard[]
}): ReactNode {
  return (
    <section className={styles.shelf} aria-labelledby="shelf-long">
      <ShelfHead
        id="long"
        title="깊이 몰입하는 롱폼"
        href="/works?format=long"
      />
      <ul className={styles.mosaic} data-count={cards.length}>
        {cards.map((card, index) => (
          <li key={card.id}>
            <Story
              card={card}
              sizes={
                index === 0
                  ? '(max-width: 1050px) 100vw, 50vw'
                  : '(max-width: 1050px) 50vw, 25vw'
              }
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Higgsfield 영화제 출품작. 조회수를 세지 않으므로 순위와 섞지 않는다. */
function FestivalFilms(): ReactNode {
  return (
    <section className={styles.shelf} aria-labelledby="shelf-curated">
      <ShelfHead
        id="curated"
        title="Higgsfield 영화제 큐레이션"
        href="/u/higgsfield"
      />
      <ul className={styles.films}>
        {HIGGSFIELD_FILMS.map((film) => (
          <li key={film.slug}>
            <Link
              href={higgsfieldWatchPath(film.slug)}
              aria-label={`${film.title} 보기`}
            >
              <span className={styles.poster}>
                <Image
                  src={film.poster}
                  alt=""
                  fill
                  unoptimized
                  sizes="(max-width: 767px) 100vw, 50vw"
                />
              </span>
              <span className={styles.filmCopy}>
                <strong>{film.title}</strong>
                <small>
                  {film.credit} · {runningTime(film.durationSec)}
                </small>
                <span>{film.logline}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function DiscoveryStoryShelves({
  items,
  latestItems = items,
  after = {},
}: {
  readonly items: readonly FeedItem[]
  readonly latestItems?: readonly FeedItem[]
  /**
   * 선반 뒤에 끼울 것. 새 작품 선반이 없으면 그 뒤에 올 것은 영화제 다음으로
   * 물러난다. 작품이 아닌 자리가 연달아 놓이지 않게 하려는 것이다.
   */
  readonly after?: Readonly<Partial<Record<'trending' | 'latest', ReactNode>>>
}): ReactNode {
  const shelves = browseShelves(items, latestItems)
  return (
    <>
      {shelves.ranked.length === 0 ? null : (
        <StoryRail
          id="trending"
          title="지금 가장 많이 보는 이야기"
          href="/works?sort=popular"
          cards={shelves.ranked}
          ranked
        />
      )}
      {after.trending}
      {shelves.latest.length === 0 ? null : (
        <StoryRail
          id="latest"
          title="새로 올라온 이야기"
          href="/works?sort=latest"
          cards={shelves.latest}
        />
      )}
      {shelves.latest.length === 0 ? null : after.latest}
      {shelves.long.length === 0 ? null : <LongForm cards={shelves.long} />}
      {shelves.short.length === 0 ? null : (
        <StoryRail
          id="short"
          title="짧게 발견하는 숏폼"
          href="/works?format=short"
          cards={shelves.short}
          tall
        />
      )}
      <FestivalFilms />
      {shelves.latest.length === 0 ? after.latest : null}
    </>
  )
}
