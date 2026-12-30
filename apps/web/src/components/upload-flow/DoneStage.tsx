'use client'

import type { ReleaseVideoResult } from '@aidream/core'
import Link from 'next/link'
import React, { useEffect, useState, type ReactNode } from 'react'

import type { UploadState } from '@/src/hooks/use-upload'

import type { Visibility } from './types'
import styles from './upload-flow.module.css'

/**
 * 변환이 끝났을 때 이 창이 열려 있으면 바로 공개한다. 닫혀 있으면 워커가
 * 1분 안에 한다. 둘이 겹치면 한쪽이 "이미 그 상태" 로 거절되는데, 결과는 같다.
 */
async function publishNow(episodeId: string): Promise<boolean> {
  const path = `/api/episodes/${encodeURIComponent(episodeId)}`
  const response = await fetch(`${path}/publish`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'PUBLISH' }),
  })
  if (response.ok) return true
  const current = await fetch(path, { cache: 'no-store' })
  if (!current.ok) return false
  const episode: unknown = await current.json()
  return (
    typeof episode === 'object' &&
    episode !== null &&
    'status' in episode &&
    episode.status === 'PUBLISHED'
  )
}

export function DoneStage({
  state,
  visibility,
  released,
  serial,
  error,
  failure,
  onEdit,
  onAgain,
  onRestart,
}: {
  readonly state: UploadState
  readonly visibility: Visibility
  readonly released: ReleaseVideoResult | undefined
  /** 시리즈에 올렸다. 다음에 할 일은 다음 화다. */
  readonly serial: boolean
  /** 저장 요청이 실패한 이유. 다시 누를 수 있다. */
  readonly error: string | undefined
  /** 저장한 뒤 영상 변환이 실패한 이유. */
  readonly failure: string | undefined
  readonly onEdit: () => void
  readonly onAgain: () => void
  readonly onRestart: (seriesId?: string) => void
}): ReactNode {
  const [live, setLive] = useState(false)
  const [copied, setCopied] = useState(false)
  const waiting = released?.status === 'SCHEDULED'
  const isLive = live || released?.status === 'PUBLISHED'
  const episodeId = released?.episodeId

  useEffect(() => {
    if (!waiting || live || state.phase !== 'ready' || episodeId === undefined)
      return
    let current = true
    void publishNow(episodeId).then(
      (done) => {
        if (current && done) setLive(true)
      },
      () => undefined,
    )
    return () => {
      current = false
    }
  }, [episodeId, live, state.phase, waiting])

  const [title, body] =
    error !== undefined
      ? ['아직 저장하지 못했어요', error]
      : failure !== undefined
        ? ['영상을 변환하지 못했어요', failure]
        : released === undefined
          ? [
              visibility === 'PUBLIC'
                ? '다 올라가면 공개할게요'
                : '다 올라가면 저장할게요',
              '올라가는 동안만 이 창을 열어 두세요.',
            ]
          : visibility === 'PRIVATE'
            ? [
                '비공개로 저장했어요',
                '나만 볼 수 있어요. 언제든 공개할 수 있어요.',
              ]
            : isLive
              ? ['공개됐어요', '이제 누구나 볼 수 있어요.']
              : [
                  '변환이 끝나면 자동으로 공개돼요',
                  '이제 창을 닫아도 돼요. 준비되면 알림으로 알려드릴게요.',
                ]

  return (
    <section className={styles.done} aria-live="polite">
      <h2 tabIndex={-1}>{title}</h2>
      <p data-warn={(error ?? failure) !== undefined || undefined}>{body}</p>
      <div>
        {released === undefined ? (
          <>
            {error === undefined ? null : (
              <button type="button" onClick={onAgain}>
                다시 하기
              </button>
            )}
            <button type="button" onClick={onEdit}>
              정보 고치기
            </button>
          </>
        ) : (
          <>
            {isLive ? (
              <Link href={`/watch/${released.episodeId}`}>보러 가기</Link>
            ) : null}
            {visibility === 'PUBLIC' && failure === undefined ? (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(
                      `${window.location.origin}/watch/${released.episodeId}`,
                    )
                    .then(() => {
                      setCopied(true)
                    })
                }}
              >
                {copied ? '복사했어요' : '링크 복사'}
              </button>
            ) : null}
            <Link href={`/studio/series/${released.seriesId}`}>
              내 작품에서 보기
            </Link>
            <button
              type="button"
              onClick={() => {
                onRestart(serial ? released.seriesId : undefined)
              }}
            >
              {failure !== undefined
                ? '다른 영상 올리기'
                : serial
                  ? `${String(released.number + 1)}화 올리기`
                  : '하나 더 올리기'}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
