'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import {
  INITIAL_PLAYER_STATE,
  PlayerEngine,
  type PlayerSource,
  type PlayerState,
} from '@/src/components/player/engine/player-engine'

export type { PlayerState }

export interface PlayerController {
  readonly engine: PlayerEngine
  readonly state: PlayerState
}

export function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  )
}

export function usePlayer(
  video: HTMLVideoElement | null,
  source: PlayerSource,
): PlayerController {
  const [engine] = useState(() => new PlayerEngine(source.startAtSec))
  const latest = useRef(source)
  latest.current = source
  const state = useSyncExternalStore(
    engine.subscribe,
    engine.getState,
    () => INITIAL_PLAYER_STATE,
  )

  const { url } = source
  const wantsSound = source.onSound !== undefined
  useEffect(() => {
    if (video === null) return
    const detach = engine.attach(video)
    // 부모가 다시 그려져 함수가 바뀌어도 영상을 새로 열지 않는다.
    const close = engine.open({
      url,
      startAtSec: latest.current.startAtSec,
      autoPlay: latest.current.autoPlay,
      onError: (code) => {
        latest.current.onError(code)
      },
      onSound: wantsSound
        ? (chunk) => {
            latest.current.onSound?.(chunk)
          }
        : undefined,
    })
    return () => {
      close()
      detach()
    }
  }, [engine, url, video, wantsSound])

  return { engine, state }
}
