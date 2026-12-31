'use client'

import { useEffect, useRef } from 'react'

export interface PlayerReports {
  readonly onProgress: (positionSec: number) => void
  readonly onWatchedSeconds: (total: number) => void
  readonly onEnded: () => void
  readonly onPause?: ((positionSec: number) => void) | undefined
}

/** 이보다 크게 건너뛴 것은 본 것이 아니라 옮긴 것이다. */
const LARGEST_STEP_SEC = 3

/** 이어보기와 조회수에 쓸 시청 기록을 알린다. */
export function usePlayerReports(
  video: HTMLVideoElement | null,
  reports: PlayerReports,
): void {
  const latest = useRef(reports)
  latest.current = reports
  useEffect(() => {
    if (video === null) return
    let watched = 0
    let previous = video.currentTime
    const onTime = (): void => {
      const step = video.currentTime - previous
      previous = video.currentTime
      if (!video.paused && step > 0 && step < LARGEST_STEP_SEC) {
        watched += step
        latest.current.onWatchedSeconds(watched)
      }
      latest.current.onProgress(video.currentTime)
    }
    const onPause = (): void => {
      if (!video.ended) latest.current.onPause?.(video.currentTime)
    }
    const onEnded = (): void => {
      latest.current.onEnded()
    }
    video.addEventListener('timeupdate', onTime)
    video.addEventListener('pause', onPause)
    video.addEventListener('ended', onEnded)
    return () => {
      video.removeEventListener('timeupdate', onTime)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('ended', onEnded)
    }
  }, [video])
}
