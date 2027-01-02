'use client'

import type { AgeRating, PlaybackResponse } from '@aidream/core'
import Link from 'next/link'
import React, { useCallback, useEffect, useState, type ReactNode } from 'react'

import { NoticeScreen } from './layout/NoticeScreen'
import { WatchPlayer } from './player/WatchPlayer'

const RATINGS: Readonly<Record<AgeRating, string>> = {
  ALL: '누구나',
  A12: '12세 이상이',
  A15: '15세 이상이',
  A19: '19세 이상이',
}

export interface AgeGateProps {
  readonly episodeId: string
  readonly rating: AgeRating
  readonly authenticated: boolean
}

export function AgeGate(props: AgeGateProps): ReactNode {
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [playback, setPlayback] = useState<PlaybackResponse | null>(null)
  const playbackUrl = `/api/episodes/${props.episodeId}/playback`

  const loadPlayback = useCallback(async (): Promise<boolean> => {
    const response = await fetch(playbackUrl, { credentials: 'same-origin' })
    if (!response.ok) return false
    setPlayback((await response.json()) as PlaybackResponse)
    return true
  }, [playbackUrl])

  useEffect(() => {
    void loadPlayback().catch(() => undefined)
  }, [loadPlayback])

  const confirm = async (): Promise<void> => {
    setSubmitting(true)
    setError(null)
    try {
      const response = await fetch(
        `/api/episodes/${props.episodeId}/age-confirm`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            confirmed: true,
          }),
        },
      )
      if (!response.ok) {
        setError(
          response.status === 401
            ? '로그인 후 확인할 수 있습니다.'
            : '연령 조건을 확인하지 못했습니다.',
        )
        return
      }
      if (!(await loadPlayback())) {
        setError('재생 정보를 불러오지 못했습니다. 다시 시도해 주세요.')
      }
    } catch {
      setError('잠시 후 다시 시도해 주세요.')
    } finally {
      setSubmitting(false)
    }
  }
  if (playback !== null) {
    return (
      <WatchPlayer playback={playback} authenticated={props.authenticated} />
    )
  }

  const needsLogin = props.rating === 'A19' && !props.authenticated
  return (
    <NoticeScreen
      inShell
      alert={error !== null}
      title="연령 확인이 필요합니다"
      description={
        error ??
        (needsLogin
          ? '19세 이상만 볼 수 있는 영상입니다. 로그인하면 확인할 수 있습니다.'
          : props.rating === 'A19'
            ? '19세 이상만 볼 수 있는 영상입니다. 가입 시 등록한 생년월일로 확인합니다.'
            : `${RATINGS[props.rating]} 볼 수 있는 영상입니다.`)
      }
      actions={
        <>
          {needsLogin ? (
            <Link
              href={`/login?next=${encodeURIComponent(`/watch/${props.episodeId}`)}`}
            >
              로그인
            </Link>
          ) : (
            <button
              type="button"
              disabled={submitting}
              aria-busy={submitting}
              onClick={() => void confirm()}
            >
              {submitting ? '확인 중' : '확인하고 재생'}
            </button>
          )}
          <Link href="/works">다른 작품 보기</Link>
        </>
      }
    />
  )
}
