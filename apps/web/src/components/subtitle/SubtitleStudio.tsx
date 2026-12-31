'use client'

import {
  LIMITS,
  SUBTITLE_SOURCE_LANGUAGES,
  SUBTITLE_TARGET_LANGUAGE,
  SubtitleOverviewSchema,
  subtitleLanguageLabel,
  type StudioSubtitleTrack,
  type SubtitleJobResponse,
  type SubtitleOverview,
} from '@aidream/core'
import React, { useCallback, useEffect, useState, type ReactNode } from 'react'

import { usePolling } from '@/src/components/messages/use-polling'

import { dropKept, keepKey } from './subtitle-keep'
import { besideKey, HOME, type SubtitlePlace } from './subtitle-place'
import { SubtitleAdd, SubtitleWrite } from './SubtitleAdd'
import { SubtitleAsk, type Question } from './SubtitleAsk'
import { SubtitleEditor, type SubtitleMedia } from './SubtitleEditor'
import { SubtitleFiles } from './SubtitleFiles'
import { SubtitleHome, type SubtitleHomeActions } from './SubtitleHome'
import { SubtitleIntro, SubtitleStart } from './SubtitleIntro'
import type { SubtitleChoice } from './SubtitleLanguageField'
import { useSubtitlePlace } from './use-subtitle-place'
import { useSubtitleSend } from './use-subtitle-send'

function isWorking(job: SubtitleJobResponse | null): boolean {
  return job?.status === 'QUEUED' || job?.status === 'RUNNING'
}

/** 영상 하나의 자막 전부. 언어 목록에서 시작해 더하고, 고치고, 공개한다. */
export function SubtitleStudio({
  title,
  backHref,
  episodeId,
  media,
  initial,
  initialPlace = HOME,
}: {
  readonly title: string
  readonly backHref: string
  readonly episodeId: string
  readonly media: SubtitleMedia
  readonly initial: SubtitleOverview
  readonly initialPlace?: SubtitlePlace
}): ReactNode {
  const [overview, setOverview] = useState(initial)
  const { place, go, swap, back } = useSubtitlePlace(initialPlace)
  // 다시 맡길 때는 지난번에 고른 언어가 그대로 있어야 한다. 처음에는 비워 둔다.
  // 미리 골라 두면 확인하지 않고 누르고, 언어가 틀리면 자막 전체가 틀린다.
  const [choice, setChoice] = useState<SubtitleChoice | undefined>(() =>
    SUBTITLE_SOURCE_LANGUAGES.find(
      (language) => language === initial.job?.sourceLanguage,
    ),
  )
  const [question, setQuestion] = useState<Question | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const { busy, error, clear, send } = useSubtitleSend()
  const url = `/api/episodes/${encodeURIComponent(episodeId)}/subtitles`
  const { job, tracks, spokenLanguage } = overview
  const working = isWorking(job)
  const languages = tracks.map((track) => track.language)
  const korean = tracks.find(
    (track) => track.language === SUBTITLE_TARGET_LANGUAGE,
  )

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

  const { at } = place
  useEffect(() => {
    clear()
  }, [at, clear])

  const move = (next: SubtitlePlace): void => {
    setNotice(null)
    go(next)
  }
  const cancel = async (): Promise<void> => {
    if ((await send('DELETE', url)) !== undefined)
      setOverview((before) => ({ ...before, job: null }))
  }
  const ask = async (): Promise<void> => {
    const sent = await send('POST', url, { sourceLanguage: choice ?? 'auto' })
    if (sent === undefined) return
    setOverview(SubtitleOverviewSchema.parse(sent.payload))
    swap(HOME)
  }
  const start = async (
    language: string,
    timingFrom: string | null,
  ): Promise<void> => {
    const sent = await send(
      'POST',
      `${url}/${language}`,
      timingFrom === null ? {} : { timingFrom },
    )
    if (sent === undefined) return
    // 시각을 빌려 온 자막을 옆에 두어야 문장이 짝이 맞는다.
    if (timingFrom !== null)
      localStorage.setItem(besideKey(episodeId, language), timingFrom)
    await refresh()
    swap({ at: 'edit', language })
  }
  const publish = async (track: StudioSubtitleTrack): Promise<void> => {
    const isPublished = !track.isPublished
    const sent = await send('PATCH', `${url}/${track.language}`, {
      isPublished,
    })
    if (sent === undefined) return
    setNotice(
      `${subtitleLanguageLabel(track.language)} 자막을 ${isPublished ? '공개했습니다' : '숨겼습니다'}.`,
    )
    await refresh()
  }
  const remove = async (track: StudioSubtitleTrack): Promise<void> => {
    if ((await send('DELETE', `${url}/${track.language}`)) === undefined) return
    // 지운 뒤 새로 만든 자막은 판 번호가 처음부터다. 옛 수정이 섞이지 않게 한다.
    dropKept(keepKey(episodeId, track.language))
    localStorage.removeItem(besideKey(episodeId, track.language))
    setNotice(`${subtitleLanguageLabel(track.language)} 자막을 지웠습니다.`)
    if (at === 'edit') back()
    await refresh()
  }

  const actions: SubtitleHomeActions = {
    onOpen: (language) => {
      move({ at: 'edit', language })
    },
    onAdd: () => {
      move({ at: 'add' })
    },
    onPublish: (track) => {
      if (track.isPublished || track.blanks === 0) {
        void publish(track)
        return
      }
      setQuestion({
        title: '쓰지 않은 문장이 있습니다',
        detail: `${String(track.blanks)}문장이 비어 있습니다. 그 장면에는 자막이 나오지 않습니다. 지금 공개할까요?`,
        action: '공개하기',
        run: () => void publish(track),
      })
    },
    onDelete: (track) => {
      setQuestion({
        title: `${subtitleLanguageLabel(track.language)} 자막을 지울까요?`,
        detail: '직접 고친 문장도 함께 사라집니다. 되돌릴 수 없습니다.',
        action: '지우기',
        run: () => void remove(track),
      })
    },
    onCancel: () => {
      setQuestion({
        title: '자막 제작을 취소할까요?',
        detail:
          tracks.length === 0
            ? '지금까지 만든 것은 남지 않습니다.'
            : '지금 있는 자막은 그대로 남습니다.',
        action: '제작 취소',
        run: () => void cancel(),
      })
    },
    onRetry: () => {
      move({ at: 'ai' })
    },
    onDismiss: () => void cancel(),
    onSpoken: (language) => {
      setOverview((before) => ({ ...before, spokenLanguage: language }))
      void send('PATCH', url, { spokenLanguage: language }).then((sent) =>
        sent === undefined ? refresh() : undefined,
      )
    },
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

  const editing =
    place.at === 'edit'
      ? tracks.find((track) => track.language === place.language)
      : undefined
  if (editing !== undefined)
    return (
      <SubtitleEditor
        key={editing.language}
        asking={asking}
        title={title}
        backHref={backHref}
        onBack={() => {
          setNotice(null)
          back()
          void refresh()
        }}
        episodeId={episodeId}
        media={media}
        track={editing}
        tracks={tracks}
        spokenLanguage={spokenLanguage}
        busy={busy}
        warning={error}
        actions={actions}
        onSaved={() => void refresh()}
        onRemake={() => {
          move({ at: 'ai' })
        }}
      />
    )

  const empty = tracks.length === 0 && (job === null || job.status === 'READY')
  // 사람이 넣은 자막을 AI 가 대신하지 않는다. 바꾸려면 먼저 지운다.
  const canAsk = !working && korean?.isAutoGenerated !== false
  const screen = ((): ReactNode => {
    if (at === 'files')
      return (
        <SubtitleFiles
          base={`${url}/`}
          existing={languages}
          durationSec={media.durationSec}
          onDone={(added) => {
            for (const language of added) dropKept(keepKey(episodeId, language))
            setNotice(
              `${added.map(subtitleLanguageLabel).join(', ')} 자막을 공개했습니다.`,
            )
            void refresh().then(() => {
              back()
            })
          }}
        />
      )
    if (at === 'write')
      return (
        <SubtitleWrite
          tracks={tracks}
          taken={working ? [...languages, SUBTITLE_TARGET_LANGUAGE] : languages}
          spokenLanguage={spokenLanguage}
          busy={busy}
          error={error}
          onStart={(language, timingFrom) => void start(language, timingFrom)}
        />
      )
    if (at === 'ai' && canAsk)
      return (
        <SubtitleStart
          job={job}
          remaking={korean !== undefined}
          choice={choice}
          busy={busy}
          error={error}
          onChoose={setChoice}
          onRequest={() => void ask()}
        />
      )
    return empty || at === 'add' ? (
      <SubtitleAdd
        first={tracks.length === 0}
        canAsk={canAsk && korean === undefined}
        spokenLanguage={spokenLanguage}
        busy={busy}
        error={error}
        onSpoken={actions.onSpoken}
        onPick={(method) => {
          // 다 넣고 뒤로 가면 이 화면이 아니라 목록이 나와야 한다.
          if (at === 'add') swap({ at: method })
          else move({ at: method })
        }}
      />
    ) : (
      <SubtitleHome
        title={title}
        overview={overview}
        base={`${url}/`}
        busy={busy}
        error={error}
        notice={notice}
        actions={actions}
      />
    )
  })()

  return (
    <SubtitleIntro
      title={title}
      backHref={backHref}
      onBack={
        at === 'home' || at === 'edit'
          ? undefined
          : () => {
              back()
            }
      }
      media={media}
      subtitles={tracks.filter((track) => track.isPublished)}
    >
      {screen}
      {asking}
    </SubtitleIntro>
  )
}
