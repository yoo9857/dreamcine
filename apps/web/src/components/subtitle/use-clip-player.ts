'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'

/** 끝나는 순간에 멈추면 자막도 함께 사라진다. 조금 앞에서 멈춰 문장을 남긴다. */
const TAIL_MS = 60
/** 시작 시각에 정확히 서면 반올림 때문에 앞 문장이 보일 때가 있다. */
const HEAD_MS = 10

export interface ClipPlayer {
  readonly attach: (video: HTMLVideoElement | null) => void
  /** 한 문장만 들려주고 멈춘다. */
  readonly play: (startMs: number, endMs: number) => void
  /** 소리 없이 그 장면을 보여 준다. */
  readonly show: (startMs: number) => void
  readonly pause: () => void
  readonly isPlaying: () => boolean
}

export function useClipPlayer(): ClipPlayer {
  const video = useRef<HTMLVideoElement | null>(null)
  const frame = useRef(0)

  const release = useCallback((): void => {
    cancelAnimationFrame(frame.current)
  }, [])
  const attach = useCallback(
    (next: HTMLVideoElement | null): void => {
      release()
      video.current?.removeEventListener('pause', release)
      video.current = next
      // 사람이 직접 멈췄다 다시 틀면 이어서 보겠다는 뜻이다.
      next?.addEventListener('pause', release)
    },
    [release],
  )
  useEffect(() => release, [release])

  return useMemo(() => {
    const seek = (startMs: number): void => {
      if (video.current !== null)
        video.current.currentTime = (startMs + HEAD_MS) / 1000
    }
    return {
      attach,
      show: (startMs) => {
        video.current?.pause()
        seek(startMs)
      },
      pause: () => {
        video.current?.pause()
      },
      isPlaying: () => video.current?.paused === false,
      play: (startMs, endMs) => {
        const target = video.current
        if (target === null) return
        release()
        seek(startMs)
        // 브라우저가 재생을 막아도 장면은 옮겨진다.
        void target.play().catch(() => undefined)
        const watch = (): void => {
          const nowMs = target.currentTime * 1000
          if (!target.seeking) {
            // 재생 막대로 다른 곳에 갔으면 더는 이 문장이 아니다.
            if (nowMs < startMs - 500 || nowMs > endMs + 1000) return
            if (nowMs >= endMs - TAIL_MS) {
              target.pause()
              // 화면 갱신이 늦어 문장을 지나쳤으면 끝으로 되돌아온다.
              if (nowMs >= endMs) target.currentTime = (endMs - TAIL_MS) / 1000
              return
            }
          }
          frame.current = requestAnimationFrame(watch)
        }
        frame.current = requestAnimationFrame(watch)
      },
    }
  }, [attach, release])
}
