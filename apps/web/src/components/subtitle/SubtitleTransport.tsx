'use client'

import { Pause, Play, Volume2, VolumeX, ZoomIn, ZoomOut } from 'lucide-react'
import React, { useEffect, useState, type ReactNode, type Ref } from 'react'

import { clockTenths } from './subtitle-draft'
import { clampScale } from './timeline-scale'

const RATES = [1, 1.5, 0.75] as const
const ZOOM_STEP = 1.5
const EVENTS = ['play', 'pause', 'volumechange', 'ratechange'] as const

/** 재생, 지금 시각, 소리, 빠르기. 영상 위에는 아무것도 얹지 않는다. */
export function SubtitleTransport({
  video,
  clock,
  durationMs,
  pxPerSec,
  onScale,
}: {
  readonly video: HTMLVideoElement | null
  /** 흐르는 시각은 화면 갱신마다 시간표가 직접 쓴다. */
  readonly clock: Ref<HTMLElement>
  readonly durationMs: number
  readonly pxPerSec: number
  readonly onScale: (pxPerSec: number) => void
}): ReactNode {
  const [, refresh] = useState(0)
  useEffect(() => {
    if (video === null) return
    const sync = (): void => {
      refresh((count) => count + 1)
    }
    sync()
    for (const name of EVENTS) video.addEventListener(name, sync)
    return () => {
      for (const name of EVENTS) video.removeEventListener(name, sync)
    }
  }, [video])
  const playing = video?.paused === false
  const muted = video?.muted === true || video?.volume === 0
  const rate = video?.playbackRate ?? 1
  return (
    <div className="studio-subtitle-transport">
      <button
        type="button"
        className="studio-subtitle-play"
        aria-label={playing ? '일시정지' : '재생'}
        onClick={() => {
          if (video === null) return
          if (video.paused) void video.play().catch(() => undefined)
          else video.pause()
        }}
      >
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
      <p>
        <b ref={clock}>{clockTenths(0)}</b> {clockTenths(durationMs)}
      </p>
      <p className="studio-subtitle-keys">
        Space 재생 · Enter 문장 추가 · Ctrl+Enter 다음 문장
      </p>
      <button
        type="button"
        aria-label={`빠르기 ${String(rate)}배`}
        onClick={() => {
          if (video === null) return
          const at = RATES.findIndex((candidate) => candidate === rate)
          video.playbackRate = RATES[(at + 1) % RATES.length] ?? 1
        }}
      >
        {String(rate)}×
      </button>
      <button
        type="button"
        aria-label={muted ? '소리 켜기' : '소리 끄기'}
        onClick={() => {
          if (video === null) return
          video.muted = !muted
          if (muted && video.volume === 0) video.volume = 1
        }}
      >
        {muted ? (
          <VolumeX aria-hidden="true" />
        ) : (
          <Volume2 aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        className="studio-subtitle-zoom"
        aria-label="시간표 넓게 보기"
        onClick={() => {
          onScale(clampScale(pxPerSec / ZOOM_STEP))
        }}
      >
        <ZoomOut aria-hidden="true" />
      </button>
      <button
        type="button"
        className="studio-subtitle-zoom"
        aria-label="시간표 크게 보기"
        onClick={() => {
          onScale(clampScale(pxPerSec * ZOOM_STEP))
        }}
      >
        <ZoomIn aria-hidden="true" />
      </button>
    </div>
  )
}
