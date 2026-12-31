'use client'

import { useCallback, useEffect, useRef } from 'react'

/** 끝에서 이보다 뒤로 가면 다시 보는 것이다. */
const REPLAY_STEP_SEC = 3

export interface WatchProgressOptions {
  readonly episodeId: string
  readonly authenticated: boolean
}
export interface WatchProgressController {
  readonly report: (positionSec: number) => void
  readonly reportPause: (positionSec: number) => void
  readonly reportWatchedSeconds: (total: number) => void
  readonly reportEnded: (positionSec: number) => void
}

function payload(positionSec: number, completed = false): string {
  return JSON.stringify({
    positionSec: Math.max(0, Math.floor(positionSec)),
    completed,
  })
}

export function useWatchProgress(
  options: WatchProgressOptions,
): WatchProgressController {
  const latestPosition = useRef<number | null>(null)
  const savedPosition = useRef<number | null>(null)
  /** 다 본 자리. 다시 보기를 누르면 비운다. */
  const finishedAt = useRef<number | null>(null)
  const viewReported = useRef(false)
  /** 아직 저장하지 않은 자리. 다 본 뒤에 '보는 중' 으로 덮어쓰지 않는다. */
  const unsaved = useCallback((): number | null => {
    const position = latestPosition.current
    if (
      position === null ||
      finishedAt.current !== null ||
      savedPosition.current === Math.floor(position)
    )
      return null
    return position
  }, [])
  const progressUrl = `/api/episodes/${options.episodeId}/progress`
  const viewsUrl = `/api/episodes/${options.episodeId}/views`
  const postProgress = useCallback(
    (positionSec: number, completed = false): void => {
      if (!options.authenticated) return
      void fetch(progressUrl, {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: payload(positionSec, completed),
      })
        .then((response) => {
          if (response.ok) savedPosition.current = Math.floor(positionSec)
        })
        .catch(() => undefined)
    },
    [options.authenticated, progressUrl],
  )

  useEffect(() => {
    if (!options.authenticated) return
    const timer = window.setInterval(() => {
      const position = unsaved()
      if (position !== null) postProgress(position)
    }, 15_000)
    return () => {
      window.clearInterval(timer)
    }
  }, [options.authenticated, postProgress, unsaved])

  useEffect(() => {
    if (!options.authenticated) return
    const beacon = (): void => {
      const position = unsaved()
      if (position === null) return
      const sent = navigator.sendBeacon(
        progressUrl,
        new Blob([payload(position)], { type: 'application/json' }),
      )
      // 탭을 닫으면 두 신호가 잇달아 온다. 같은 자리를 두 번 보내지 않는다.
      if (sent) savedPosition.current = Math.floor(position)
    }
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') beacon()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', beacon)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', beacon)
      // 사이트 안에서 다른 영상으로 옮기면 위의 두 신호가 오지 않는다.
      beacon()
    }
  }, [options.authenticated, progressUrl, unsaved])

  useEffect(() => {
    latestPosition.current = null
    savedPosition.current = null
    finishedAt.current = null
    viewReported.current = false
  }, [options.episodeId])

  return {
    report(positionSec) {
      if (positionSec < (finishedAt.current ?? 0) - REPLAY_STEP_SEC)
        finishedAt.current = null
      latestPosition.current = positionSec
    },
    reportPause(positionSec) {
      latestPosition.current = positionSec
      postProgress(positionSec)
    },
    reportWatchedSeconds(total) {
      if (total < 30 || viewReported.current) return
      viewReported.current = true
      void fetch(viewsUrl, {
        method: 'POST',
        credentials: 'same-origin',
      }).catch(() => undefined)
    },
    reportEnded(positionSec) {
      latestPosition.current = positionSec
      finishedAt.current = positionSec
      postProgress(positionSec, true)
    },
  }
}
