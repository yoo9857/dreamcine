'use client'

import type { PublishEpisodeInput, PublishEpisodeResponse } from '@aidream/core'
import { useRouter } from 'next/navigation'
import React, { useState, type ReactNode } from 'react'

import { readApiError } from '@/src/lib/error-messages'
import type { StudioEpisodeState } from '@/src/services/studio/get-studio-works'

import { dayTimeLabel } from './studio-format'
import styles from './works.module.css'

type Tone = 'live' | 'wait' | 'fail' | 'off'

export function isConverting(
  episode: Pick<StudioEpisodeState, 'assetStatus'>,
): boolean {
  return (
    episode.assetStatus !== null &&
    episode.assetStatus !== 'READY' &&
    episode.assetStatus !== 'FAILED'
  )
}

function describe(episode: StudioEpisodeState): {
  readonly tone: Tone
  readonly label: string
  readonly note?: string
} {
  if (episode.status === 'REMOVED') return { tone: 'fail', label: '삭제됨' }
  if (episode.assetStatus === null) return { tone: 'fail', label: '영상 없음' }
  if (episode.assetStatus === 'FAILED') {
    return { tone: 'fail', label: '변환 실패' }
  }
  if (isConverting(episode)) {
    return {
      tone: 'wait',
      label: '변환 중',
      note: episode.status === 'SCHEDULED' ? '끝나면 공개돼요' : '비공개예요',
    }
  }
  if (episode.status === 'PUBLISHED') return { tone: 'live', label: '공개' }
  if (episode.status === 'SCHEDULED') {
    return {
      tone: 'wait',
      label: '공개 예정',
      ...(episode.publishAt === null
        ? {}
        : { note: dayTimeLabel(episode.publishAt) }),
    }
  }
  return { tone: 'off', label: '비공개' }
}

/** 한 시간 뒤. `datetime-local` 이 받는 이 기기의 시각이다. */
function inAnHour(): string {
  const date = new Date(Date.now() + 60 * 60 * 1000)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
}

/**
 * 회차의 공개 상태. 보는 자리에서 바로 바꾼다.
 *
 * 쓸 수 없는 선택지는 넣지 않는다. 변환이 끝나지 않은 영상은 공개할 수 없으니
 * 고르는 칸 대신 지금 무엇을 하고 있는지만 보여준다.
 */
export function EpisodeState({
  episode,
}: {
  readonly episode: StudioEpisodeState
}): ReactNode {
  const router = useRouter()
  /** 방금 바꾼 값. 서버가 새 상태를 돌려주면 그것이 이긴다. */
  const [changed, setChanged] = useState<
    Pick<StudioEpisodeState, 'status' | 'publishAt'> & { readonly from: string }
  >()
  const now =
    changed?.from === episode.status ? { ...episode, ...changed } : episode
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [scheduleAt, setScheduleAt] = useState<string>()

  const send = async (
    path: string,
    body: PublishEpisodeInput | undefined,
  ): Promise<void> => {
    setBusy(true)
    setError(undefined)
    try {
      const response = await fetch(path, {
        method: 'POST',
        ...(body === undefined
          ? {}
          : {
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(body),
            }),
      })
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        setError(
          readApiError(payload)?.message ??
            '바꾸지 못했어요. 잠시 후 다시 해주세요.',
        )
      } else if (body !== undefined) {
        const { status, publishAt } = payload as PublishEpisodeResponse
        setChanged({ from: episode.status, status, publishAt })
        setScheduleAt(undefined)
      }
      // 다른 창이나 워커가 먼저 바꿨을 수 있다. 실패해도 지금 상태를 다시 읽는다.
      router.refresh()
    } catch {
      setError('연결이 끊겼어요. 다시 해주세요.')
    } finally {
      setBusy(false)
    }
  }
  const publish = (body: PublishEpisodeInput): Promise<void> =>
    send(`/api/episodes/${encodeURIComponent(now.id)}/publish`, body)

  const pick = (next: string): void => {
    if (next === 'LATER') {
      setError(undefined)
      setScheduleAt(inAnHour())
    } else if (next === 'PRIVATE') {
      void publish({ action: 'HIDE' })
    } else if (next === 'PUBLIC') {
      void publish({ action: now.status === 'HIDDEN' ? 'UNHIDE' : 'PUBLISH' })
    }
  }
  const schedule = (): void => {
    const at = new Date(scheduleAt ?? '')
    if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
      setError('지금보다 뒤의 시각을 골라주세요.')
      return
    }
    void publish({ action: 'SCHEDULE', publishAt: at.toISOString() })
  }

  const { label, note, tone } = describe(now)
  const changeable =
    now.assetStatus === 'READY' &&
    now.status !== 'REMOVED' &&
    scheduleAt === undefined
  return (
    <div className={styles.state} data-tone={tone}>
      {changeable ? (
        <select
          aria-label={`${now.title} 공개 상태`}
          value=""
          disabled={busy}
          onChange={(event) => {
            pick(event.currentTarget.value)
          }}
        >
          <option value="" hidden>
            {label}
          </option>
          {now.status === 'PUBLISHED' ? (
            <option value="PRIVATE">비공개로 바꾸기</option>
          ) : (
            <option value="PUBLIC">지금 공개하기</option>
          )}
          {now.status === 'DRAFT' ? (
            <option value="LATER">시간 정해서 공개하기</option>
          ) : null}
        </select>
      ) : (
        <strong>{label}</strong>
      )}
      {note === undefined ? null : <small>{note}</small>}
      {now.assetStatus === 'FAILED' && now.assetId !== null ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            void send(
              `/api/assets/${encodeURIComponent(now.assetId ?? '')}/retry`,
              undefined,
            )
          }}
        >
          다시 변환하기
        </button>
      ) : null}
      {scheduleAt === undefined ? null : (
        <div className={styles.schedule}>
          <label>
            <span className="sr-only">공개할 시각</span>
            <input
              type="datetime-local"
              value={scheduleAt}
              onChange={(event) => {
                setScheduleAt(event.currentTarget.value)
              }}
            />
          </label>
          <button type="button" disabled={busy} onClick={schedule}>
            예약하기
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setScheduleAt(undefined)
              setError(undefined)
            }}
          >
            취소
          </button>
        </div>
      )}
      {error === undefined ? null : <p role="alert">{error}</p>}
    </div>
  )
}
