'use client'

import {
  LIMITS,
  SUBTITLE_SOURCE_LANGUAGES,
  SubtitleOverviewSchema,
  subtitleLanguageLabel,
  type SubtitleJobResponse,
  type SubtitleOverview,
} from '@aidream/core'
import { Button, Progress } from '@aidream/ui'
import { AlertCircle, Captions, Clock3 } from 'lucide-react'
import React, { useCallback, useState, type ReactNode } from 'react'

import { usePolling } from '@/src/components/messages/use-polling'
import { readApiError } from '@/src/lib/error-messages'

import { dropKept, keepKey } from './subtitle-keep'
import { SubtitleEditor, type SubtitleMedia } from './SubtitleEditor'
import {
  SubtitleLanguageField,
  type SubtitleChoice,
} from './SubtitleLanguageField'

const FAILURE_TEXT: Readonly<Record<string, string>> = {
  NO_SPEECH: '영상에서 대사를 찾지 못했습니다. 음악만 있는 영상일 수 있습니다.',
  MEDIA: '영상의 소리를 읽지 못했습니다.',
  ENGINE_LOST: '자막을 만들던 중 연결이 끊겼습니다.',
}

function isWorking(job: SubtitleJobResponse | null): boolean {
  return job?.status === 'QUEUED' || job?.status === 'RUNNING'
}

function WorkingPanel({
  job,
  engineOnline,
  onCancel,
  busy,
}: {
  readonly job: SubtitleJobResponse
  readonly engineOnline: boolean | null
  readonly onCancel: () => void
  readonly busy: boolean
}): ReactNode {
  const running = job.status === 'RUNNING'
  return (
    <section className="studio-subtitle-panel" role="status">
      {running ? (
        <Captions aria-hidden="true" />
      ) : (
        <Clock3 aria-hidden="true" />
      )}
      <h2>
        {running
          ? '한국어 자막을 만들고 있습니다'
          : '자막 제작을 기다리고 있습니다'}
      </h2>
      <p>
        {running
          ? `${subtitleLanguageLabel(job.sourceLanguage)} 대사를 듣고 한국어로 옮기는 중입니다. 보통 영상 길이의 두 배쯤 걸립니다.`
          : engineOnline === false
            ? '지금은 자막 제작이 잠시 쉬고 있습니다. 다시 시작되면 순서대로 자동으로 만들어집니다.'
            : job.ahead === 0
              ? '곧 시작합니다.'
              : `앞에 ${String(job.ahead)}개 영상이 있습니다.`}{' '}
        이 페이지를 떠나도 되고, 완성되면 알림으로 알려드립니다.
      </p>
      {running ? (
        <Progress value={job.progress} label="자막 제작 진행률" />
      ) : null}
      <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
        제작 취소
      </Button>
    </section>
  )
}

export function SubtitleStudio({
  episodeId,
  media,
  initial,
}: {
  readonly episodeId: string
  readonly media: SubtitleMedia
  readonly initial: SubtitleOverview
}): ReactNode {
  const [overview, setOverview] = useState(initial)
  // 다시 맡길 때 지난번에 고른 언어가 그대로 있어야 한다.
  const [choice, setChoice] = useState<SubtitleChoice>(
    () =>
      SUBTITLE_SOURCE_LANGUAGES.find(
        (language) => language === initial.job?.sourceLanguage,
      ) ?? 'ja',
  )
  const [remaking, setRemaking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const url = `/api/episodes/${encodeURIComponent(episodeId)}/subtitles`
  const { job, tracks } = overview
  const working = isWorking(job)
  const korean = tracks.find((track) => track.language === 'ko') ?? null
  const original = tracks.find((track) => track.language !== 'ko') ?? null

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch(url, { cache: 'no-store' })
      if (!response.ok) return
      setOverview(SubtitleOverviewSchema.parse(await response.json()))
    } catch {
      // 다음 차례에 다시 묻는다.
      return
    }
  }, [url])
  usePolling(refresh, LIMITS.SUBTITLE_STATUS_POLL_SEC * 1000, working)

  const send = async (
    method: 'POST' | 'DELETE',
    fallback: string,
    scope: 'job' | 'all' = 'all',
  ): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(
        method === 'DELETE' ? `${url}?scope=${scope}` : url,
        {
          method,
          ...(method === 'POST'
            ? {
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ sourceLanguage: choice ?? 'auto' }),
              }
            : {}),
        },
      )
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null)
        setError(readApiError(payload)?.message ?? fallback)
        return
      }
      setRemaking(false)
      // 지운 뒤 새로 만든 자막은 판 번호가 처음부터다. 옛 수정이 섞이지 않게 한다.
      if (method === 'DELETE' && scope === 'all')
        dropKept(keepKey(episodeId, 'ko'))
      setOverview(
        method === 'DELETE'
          ? {
              ...overview,
              job: null,
              ...(scope === 'all' ? { tracks: [] } : {}),
            }
          : SubtitleOverviewSchema.parse(await response.json()),
      )
    } catch {
      setError('네트워크 연결을 확인한 뒤 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }
  const request = (): void => {
    void send('POST', '자막 제작을 맡기지 못했습니다.')
  }
  const discard = (question: string, scope: 'job' | 'all'): void => {
    if (window.confirm(question))
      void send('DELETE', '요청을 처리하지 못했습니다.', scope)
  }

  const alert =
    error === null ? null : (
      <p role="alert" className="studio-registration-error">
        {error}
      </p>
    )

  if (working && job !== null)
    return (
      <>
        {alert}
        <WorkingPanel
          job={job}
          engineOnline={overview.engineOnline}
          busy={busy}
          onCancel={() => {
            discard(
              korean === null
                ? '자막 제작을 취소할까요?'
                : '제작을 취소할까요? 지금 있는 자막은 그대로 남습니다.',
              'job',
            )
          }}
        />
      </>
    )

  if (korean === null || remaking)
    return (
      <>
        {alert}
        <section className="studio-subtitle-panel">
          {job?.status === 'FAILED' ? (
            <AlertCircle aria-hidden="true" />
          ) : (
            <Captions aria-hidden="true" />
          )}
          <h2>
            {job?.status === 'FAILED'
              ? '자막을 만들지 못했습니다'
              : remaking
                ? '자막을 처음부터 다시 만듭니다'
                : '외국어 영상에 한국어 자막을 넣어 드립니다'}
          </h2>
          <p>
            {job?.status === 'FAILED'
              ? `${FAILURE_TEXT[job.errorCode ?? ''] ?? '제작 중 문제가 생겼습니다.'} 언어를 확인하고 다시 맡겨 주세요.`
              : remaking
                ? '새 자막이 완성되면 지금 자막과 직접 고친 문장을 대신합니다. 완성될 때까지는 지금 자막이 그대로 보입니다.'
                : 'ilog가 대사를 듣고 한국어로 옮겨 시간까지 맞춥니다. 완성된 문장은 직접 고칠 수 있습니다.'}
          </p>
          <SubtitleLanguageField
            value={choice}
            onChange={setChoice}
            disabled={busy}
          />
          <div className="studio-subtitle-actions">
            <Button type="button" loading={busy} onClick={request}>
              한국어 자막 만들기
            </Button>
            {remaking ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setRemaking(false)
                }}
              >
                돌아가기
              </Button>
            ) : null}
          </div>
        </section>
      </>
    )

  return (
    <>
      {alert}
      {job?.status === 'FAILED' ? (
        <p role="alert" className="studio-registration-error">
          다시 만들기에 실패해 이전 자막을 그대로 두었습니다.
        </p>
      ) : null}
      <SubtitleEditor
        episodeId={episodeId}
        media={media}
        track={korean}
        original={original}
        busy={busy}
        onRemake={() => {
          setRemaking(true)
        }}
        onDelete={() => {
          discard('자막을 지울까요? 고친 문장도 함께 사라집니다.', 'all')
        }}
      />
    </>
  )
}
