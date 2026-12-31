'use client'

import { Pause, Play } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useRef, useState, type ReactNode } from 'react'

import { runningTime, type HeroStory } from './browse-lineup'
import { DiscoveryBackdrop } from './DiscoveryBackdrop'
import { HeroLikeButton } from './HeroLikeButton'
import styles from './browse-hero.module.css'

export interface HeroSlide extends HeroStory {
  readonly synopsis: string | null
}

const SWIPE = 48

/**
 * 둘러보기 첫 화면. 대표작을 화면 끝까지 채워 차례로 소개한다. 한 바퀴를 돌면
 * 첫 작품에서 멈추고, 직접 고르면 그 작품에 머문다. 넘어가는 때는 아래쪽 줄이
 * 차오르는 애니메이션이 정하므로, 움직임을 줄인 기기에서는 저절로 넘어가지 않는다.
 */
export function BrowseHero({
  slides,
}: {
  readonly slides: readonly HeroSlide[]
}): ReactNode {
  const [index, setIndex] = useState(0)
  const [leaving, setLeaving] = useState<number | null>(null)
  const [playing, setPlaying] = useState(true)
  const touchX = useRef<number | null>(null)
  const several = slides.length > 1

  function show(next: number): void {
    if (next === index) return
    setLeaving(index)
    setIndex(next)
  }

  function step(direction: 1 | -1): void {
    setPlaying(false)
    show((index + direction + slides.length) % slides.length)
  }

  return (
    <section
      className={styles.hero}
      aria-label="추천 작품"
      onTouchStart={(event) => {
        touchX.current = event.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(event) => {
        const start = touchX.current
        const end = event.changedTouches[0]?.clientX
        touchX.current = null
        if (!several || start === null || end === undefined) return
        if (Math.abs(end - start) >= SWIPE) step(end < start ? 1 : -1)
      }}
    >
      {slides.map((slide, position) => {
        const active = position === index
        const backdrop =
          active || position === leaving ? (
            <DiscoveryBackdrop episodeId={slide.episodeId} />
          ) : null
        return (
          <div
            className={styles.scene}
            data-active={active || undefined}
            data-portrait={slide.portrait || undefined}
            aria-hidden="true"
            key={slide.episodeId}
            onTransitionEnd={(event) => {
              if (event.target === event.currentTarget && !active)
                setLeaving(null)
            }}
          >
            <div className={styles.picture}>
              {slide.imageUrl === null ? null : (
                <Image
                  src={slide.imageUrl}
                  alt=""
                  fill
                  priority={position === 0}
                  unoptimized={slide.imageUrl.startsWith('http')}
                  sizes="100vw"
                />
              )}
              {slide.portrait ? null : backdrop}
            </div>
            {slide.portrait && slide.imageUrl !== null ? (
              <div className={styles.portrait}>
                <Image
                  src={slide.imageUrl}
                  alt=""
                  fill
                  unoptimized={slide.imageUrl.startsWith('http')}
                  sizes="360px"
                />
                {backdrop}
              </div>
            ) : null}
          </div>
        )
      })}
      <div className={styles.shade} />
      <div className={styles.stage}>
        <div className={styles.copies} aria-live={playing ? 'off' : 'polite'}>
          {slides.map((slide, position) => (
            <div
              className={styles.copy}
              hidden={position !== index}
              key={slide.episodeId}
            >
              <h1 data-long={slide.title.length > 12 || undefined}>
                {slide.title}
              </h1>
              <p className={styles.meta}>
                <span>{slide.creator}</span>
                {slide.episodeTitle === null ? null : (
                  <span>{slide.episodeTitle}</span>
                )}
                {slide.durationSec === null ? null : (
                  <span>{runningTime(slide.durationSec)}</span>
                )}
              </p>
              {slide.synopsis === null ? null : (
                <p className={styles.synopsis}>{slide.synopsis}</p>
              )}
              <div className={styles.actions}>
                <Link href={`/watch/${slide.episodeId}`}>
                  <Play aria-hidden="true" /> 지금 재생
                </Link>
                <HeroLikeButton
                  episodeId={slide.episodeId}
                  initialLiked={slide.isLiked}
                  initialCount={slide.likeCount}
                  authenticated
                />
              </div>
            </div>
          ))}
        </div>
        {several ? (
          <div className={styles.lineup} data-playing={playing || undefined}>
            <button
              type="button"
              className={styles.pause}
              aria-label={playing ? '자동 넘김 멈추기' : '자동 넘김 켜기'}
              onClick={() => {
                setPlaying((current) => !current)
              }}
            >
              {playing ? (
                <Pause aria-hidden="true" />
              ) : (
                <Play aria-hidden="true" />
              )}
            </button>
            <ul>
              {slides.map((slide, position) => (
                <li key={slide.episodeId}>
                  <button
                    type="button"
                    aria-label={`${slide.title} 소개 보기`}
                    aria-current={position === index}
                    onClick={() => {
                      setPlaying(false)
                      show(position)
                    }}
                  >
                    <span className={styles.frame}>
                      {slide.imageUrl === null ? null : (
                        <Image
                          src={slide.imageUrl}
                          alt=""
                          fill
                          unoptimized={slide.imageUrl.startsWith('http')}
                          sizes="180px"
                        />
                      )}
                    </span>
                    <span className={styles.name}>{slide.title}</span>
                    <span className={styles.progress}>
                      {position === index ? (
                        <i
                          onAnimationEnd={() => {
                            const next = (index + 1) % slides.length
                            if (next === 0) setPlaying(false)
                            show(next)
                          }}
                        />
                      ) : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  )
}
