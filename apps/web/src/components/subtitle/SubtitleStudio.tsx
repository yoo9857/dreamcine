'use client'

import {
  LIMITS,
  SUBTITLE_SOURCE_LANGUAGES,
  SubtitleOverviewSchema,
  type SubtitleJobResponse,
  type SubtitleOverview,
} from '@aidream/core'
import React, { useCallback, useState, type ReactNode } from 'react'

import { usePolling } from '@/src/components/messages/use-polling'
import { readApiError } from '@/src/lib/error-messages'

import { dropKept, keepKey } from './subtitle-keep'
import { SubtitleAsk, type Question } from './SubtitleAsk'
import { SubtitleEditor, type SubtitleMedia } from './SubtitleEditor'
import { SubtitleIntro, SubtitleStart, SubtitleWorking } from './SubtitleIntro'
import type { SubtitleChoice } from './SubtitleLanguageField'

function isWorking(job: SubtitleJobResponse | null): boolean {
  return job?.status === 'QUEUED' || job?.status === 'RUNNING'
}

export function SubtitleStudio({
  title,
  backHref,
  episodeId,
  media,
  initial,
}: {
  readonly title: string
  readonly backHref: string
  readonly episodeId: string
  readonly media: SubtitleMedia
  readonly initial: SubtitleOverview
}): ReactNode {
  const [overview, setOverview] = useState(initial)
  // 다시 맡길 때는 지난번에 고른 언어가 그대로 있어야 한다. 처음에는 비워 둔다.
  // 미리 골라 두면 확인하지 않고 누르고, 언어가 틀리면 자막 전체가 틀린다.
  const [choice, setChoice] = useState<SubtitleChoice | undefined>(() =>
    SUBTITLE_SOURCE_LANGUAGES.find(
      (language) => language === initial.job?.sourceLanguage,
    ),
  )
  const [remaking, setRemaking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [question, setQuestion] = useState<Question | null>(null)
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
  const discard = (
    words: Omit<Question, 'run'>,
    scope: 'job' | 'all',
  ): void => {
    setQuestion({
      ...words,
      run: () => void send('DELETE', '요청을 처리하지 못했습니다.', scope),
    })
  }
  const asking =
    question === null ? null : (
      <SubtitleAsk
        question={question}
        onClose={() => {
          setQuestion(null)
        }}
      />
    )

  if (korean === null || remaking || working)
    return (
      <SubtitleIntro title={title} backHref={backHref} media={media}>
        {working && job !== null ? (
          <SubtitleWorking
            job={job}
            engineOnline={overview.engineOnline}
            busy={busy}
            error={error}
            onCancel={() => {
              discard(
                {
                  title: '자막 제작을 취소할까요?',
                  detail:
                    korean === null
                      ? '지금까지 만든 것은 남지 않습니다.'
                      : '지금 있는 자막은 그대로 남습니다.',
                  action: '제작 취소',
                },
                'job',
              )
            }}
          />
        ) : (
          <SubtitleStart
            job={job}
            remaking={remaking}
            choice={choice}
            busy={busy}
            error={error}
            onChoose={setChoice}
            onRequest={request}
            onBack={() => {
              setRemaking(false)
            }}
          />
        )}
        {asking}
      </SubtitleIntro>
    )

  return (
    <SubtitleEditor
      asking={asking}
      title={title}
      backHref={backHref}
      episodeId={episodeId}
      media={media}
      track={korean}
      original={original}
      busy={busy}
      warning={
        error ??
        (job?.status === 'FAILED'
          ? '다시 만들지 못해 이전 자막을 그대로 두었습니다.'
          : null)
      }
      onRemake={() => {
        setRemaking(true)
      }}
      onDelete={() => {
        discard(
          {
            title: '자막을 지울까요?',
            detail: '직접 고친 문장도 함께 사라집니다. 되돌릴 수 없습니다.',
            action: '지우기',
          },
          'all',
        )
      }}
    />
  )
}
