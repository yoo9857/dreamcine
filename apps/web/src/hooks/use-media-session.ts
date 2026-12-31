'use client'

import { useEffect } from 'react'

import type { PlayerEngine } from '@/src/components/player/engine/player-engine'
import { SKIP_SEC } from './use-player-keys'

export interface MediaCard {
  readonly title: string | undefined
  readonly artist: string | undefined
  readonly posterUrl: string | undefined
}

/** 잠금 화면과 이어폰 버튼으로도 다룰 수 있게 한다. */
export function useMediaSession(
  engine: PlayerEngine,
  video: HTMLVideoElement | null,
  card: MediaCard,
): void {
  const { title, artist, posterUrl } = card
  useEffect(() => {
    if (
      video === null ||
      title === undefined ||
      !('mediaSession' in navigator) ||
      typeof MediaMetadata === 'undefined'
    )
      return
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      ...(artist === undefined ? {} : { artist }),
      ...(posterUrl === undefined ? {} : { artwork: [{ src: posterUrl }] }),
    })
    return () => {
      navigator.mediaSession.metadata = null
    }
  }, [artist, posterUrl, title, video])

  useEffect(() => {
    if (video === null || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    const actions: readonly [MediaSessionAction, MediaSessionActionHandler][] =
      [
        ['play', () => void engine.play()],
        [
          'pause',
          () => {
            engine.pause()
          },
        ],
        [
          'seekbackward',
          ({ seekOffset }) => {
            engine.seekBy(-(seekOffset ?? SKIP_SEC))
          },
        ],
        [
          'seekforward',
          ({ seekOffset }) => {
            engine.seekBy(seekOffset ?? SKIP_SEC)
          },
        ],
        [
          'seekto',
          ({ seekTime }) => {
            if (seekTime !== undefined) engine.seek(seekTime)
          },
        ],
      ]
    const handle = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ): void => {
      try {
        session.setActionHandler(action, handler)
      } catch {
        // 브라우저마다 받아 주는 동작이 다르다. 모르는 것은 건너뛴다.
        return
      }
    }
    for (const [action, handler] of actions) handle(action, handler)

    const report = (): void => {
      session.playbackState = video.paused ? 'paused' : 'playing'
      if (
        !(Number.isFinite(video.duration) && video.duration > 0) ||
        typeof session.setPositionState !== 'function'
      )
        return
      session.setPositionState({
        duration: video.duration,
        playbackRate: video.playbackRate,
        position: Math.min(video.currentTime, video.duration),
      })
    }
    // 위치는 시스템이 속도로 이어서 센다. 흐름이 바뀔 때만 알려 준다.
    const moments = ['playing', 'pause', 'seeked', 'ratechange'] as const
    for (const name of moments) video.addEventListener(name, report)
    return () => {
      for (const name of moments) video.removeEventListener(name, report)
      for (const [action] of actions) handle(action, null)
    }
  }, [engine, video])
}
