'use client'

import {
  cuesToSrt,
  SPOKEN_LANGUAGES,
  SUBTITLE_TARGET_LANGUAGE,
  SubtitleDocumentSchema,
  subtitleLanguageLabel,
  subtitleLanguageNative,
  type StudioSubtitleTrack,
  type SubtitleJobResponse,
  type SubtitleOverview,
} from '@aidream/core'
import {
  Button,
  DropdownMenu,
  IconButton,
  Progress,
  type DropdownMenuItem,
} from '@aidream/ui'
import { Download, EllipsisVertical, Eye, EyeOff, Trash2 } from 'lucide-react'
import React, { useState, type ReactNode } from 'react'

import { downloadText } from './subtitle-file'

export const FAILURE_TEXT: Readonly<Record<string, string>> = {
  NO_SPEECH: '영상에서 대사를 찾지 못했습니다. 음악만 있는 영상일 수 있습니다.',
  MEDIA: '영상의 소리를 읽지 못했습니다.',
  ENGINE_LOST: '자막을 만들던 중 연결이 끊겼습니다.',
}

/** 엔진은 이 지점까지 대사를 듣고, 그 뒤로 옮긴다. */
const TRANSLATE_FROM = 50

const count = (value: number): string => value.toLocaleString('ko')

/** 한 줄로 말하는 자막의 사정. 작가가 할 일이 있으면 그것부터 말한다. */
export function trackState(track: StudioSubtitleTrack): string {
  const written = track.sentences - track.blanks
  if (!track.isPublished)
    return written === 0
      ? '작성 전'
      : track.blanks > 0
        ? `작성 중 · ${count(track.sentences)}문장 중 ${count(written)}문장`
        : `공개 전 · ${count(written)}문장`
  if (track.checks > 0) return `공개 중 · 확인할 문장 ${count(track.checks)}개`
  if (track.blanks > 0) return `공개 중 · 쓸 문장 ${count(track.blanks)}개`
  return `공개 중 · ${count(written)}문장`
}

export interface SubtitleHomeActions {
  readonly onOpen: (language: string) => void
  readonly onAdd: () => void
  readonly onPublish: (track: StudioSubtitleTrack) => void
  readonly onDelete: (track: StudioSubtitleTrack) => void
  readonly onCancel: () => void
  readonly onRetry: () => void
  readonly onDismiss: () => void
  readonly onSpoken: (language: string) => void
}

/** 이 영상의 자막 전부. 언어마다 한 줄이다. */
export function SubtitleHome({
  title,
  overview,
  base,
  busy,
  error,
  notice,
  actions,
}: {
  readonly title: string
  readonly overview: SubtitleOverview
  readonly base: string
  readonly busy: boolean
  readonly error: string | null
  readonly notice: string | null
  readonly actions: SubtitleHomeActions
}): ReactNode {
  const { job, tracks, spokenLanguage, engineOnline } = overview
  const [broken, setBroken] = useState(false)
  const download = async (track: StudioSubtitleTrack): Promise<void> => {
    setBroken(false)
    try {
      const response = await fetch(base + track.language, { cache: 'no-store' })
      if (!response.ok) throw new Error('subtitle-unavailable')
      const { cues } = SubtitleDocumentSchema.parse(await response.json())
      downloadText(`${title}.${track.language}.srt`, cuesToSrt(cues))
    } catch {
      setBroken(true)
    }
  }
  const alert = error ?? (broken ? '파일을 내려받지 못했습니다.' : null)
  return (
    <section className="studio-subtitle-ask">
      <h2>자막</h2>
      <p role="status">
        {notice ?? '시청자의 언어에 맞는 자막이 저절로 켜집니다.'}
      </p>
      <ul className="studio-subtitle-tracks">
        {job === null || job.status === 'READY' ? null : (
          <li>
            <JobRow
              job={job}
              engineOnline={engineOnline}
              busy={busy}
              actions={actions}
            />
          </li>
        )}
        {tracks.map((track) => (
          <li key={track.language}>
            <button
              type="button"
              onClick={() => {
                actions.onOpen(track.language)
              }}
            >
              <LanguageName language={track.language} />
              <small data-draft={!track.isPublished}>{trackState(track)}</small>
            </button>
            <DropdownMenu
              className="studio-subtitle-menu"
              trigger={
                <IconButton
                  label={`${subtitleLanguageLabel(track.language)} 자막 더 보기`}
                  disabled={busy}
                  icon={<EllipsisVertical aria-hidden="true" />}
                />
              }
              items={trackMenu(track, actions, () => void download(track))}
            />
          </li>
        ))}
      </ul>
      <SpokenLanguage
        value={spokenLanguage}
        busy={busy}
        onChange={actions.onSpoken}
      />
      <footer>
        {alert === null ? null : <p role="alert">{alert}</p>}
        <Button type="button" size="lg" onClick={actions.onAdd}>
          언어 추가
        </Button>
      </footer>
    </section>
  )
}

/**
 * 영상에서 말하는 언어. 이것이 틀리면 자막이 필요한 사람에게 켜지지 않으므로
 * 무엇에 쓰는지 함께 말한다.
 */
export function SpokenLanguage({
  value,
  busy,
  onChange,
}: {
  readonly value: string
  readonly busy: boolean
  readonly onChange: (language: string) => void
}): ReactNode {
  return (
    <div className="studio-subtitle-speech">
      <label className="studio-subtitle-spoken">
        <span>영상에서 말하는 언어</span>
        <select
          value={value}
          disabled={busy}
          onChange={(event) => {
            onChange(event.target.value)
          }}
        >
          {SPOKEN_LANGUAGES.every(({ code }) => code !== value) ? (
            <option value={value}>{subtitleLanguageLabel(value)}</option>
          ) : null}
          {SPOKEN_LANGUAGES.map(({ code, label }) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p>이 언어를 쓰는 시청자에게는 자막을 끈 채로 보여 줍니다.</p>
    </div>
  )
}

export function LanguageName({
  language,
}: {
  readonly language: string
}): ReactNode {
  const native = subtitleLanguageNative(language)
  const label = subtitleLanguageLabel(language)
  return (
    <span>
      {label}
      {native === label ? null : <i lang={language}>{native}</i>}
    </span>
  )
}

/** 목록과 편집 화면이 같은 차림표를 쓴다. */
export function trackMenu(
  track: StudioSubtitleTrack,
  actions: Pick<SubtitleHomeActions, 'onPublish' | 'onDelete'>,
  onDownload: () => void,
): readonly DropdownMenuItem[] {
  const written = track.sentences > track.blanks
  return [
    {
      id: 'publish',
      label: track.isPublished ? '시청자에게 숨기기' : '시청자에게 공개',
      disabled: !track.isPublished && !written,
      icon: track.isPublished ? (
        <EyeOff size={16} aria-hidden="true" />
      ) : (
        <Eye size={16} aria-hidden="true" />
      ),
      onSelect: () => {
        actions.onPublish(track)
      },
    },
    {
      id: 'download',
      label: '파일로 내려받기',
      disabled: !written,
      icon: <Download size={16} aria-hidden="true" />,
      onSelect: onDownload,
    },
    {
      id: 'delete',
      label: '자막 지우기',
      icon: <Trash2 size={16} aria-hidden="true" />,
      destructive: true,
      onSelect: () => {
        actions.onDelete(track)
      },
    },
  ]
}

/** AI 에게 맡긴 자막. 만드는 동안과 실패했을 때만 보인다. */
function JobRow({
  job,
  engineOnline,
  busy,
  actions,
}: {
  readonly job: SubtitleJobResponse
  readonly engineOnline: boolean | null
  readonly busy: boolean
  readonly actions: SubtitleHomeActions
}): ReactNode {
  const failed = job.status === 'FAILED'
  const running = job.status === 'RUNNING'
  return (
    <div className="studio-subtitle-job" role="status">
      <LanguageName language={SUBTITLE_TARGET_LANGUAGE} />
      <small data-problem={failed}>
        {failed
          ? (FAILURE_TEXT[job.errorCode ?? ''] ?? '제작 중 문제가 생겼습니다.')
          : jobText(job, engineOnline)}
      </small>
      {running ? (
        <Progress hideLabel value={job.progress} label="자막 제작 진행률" />
      ) : null}
      <div>
        {failed ? (
          <button type="button" disabled={busy} onClick={actions.onRetry}>
            다시 맡기기
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={failed ? actions.onDismiss : actions.onCancel}
        >
          {failed ? '그만두기' : '제작 취소'}
        </button>
      </div>
    </div>
  )
}

function jobText(
  job: SubtitleJobResponse,
  engineOnline: boolean | null,
): string {
  if (job.status === 'RUNNING') {
    const spoken =
      job.sourceLanguage === 'auto'
        ? ''
        : `${subtitleLanguageLabel(job.sourceLanguage)} `
    return `${
      job.progress < TRANSLATE_FROM
        ? `AI가 ${spoken}대사를 듣고 있습니다`
        : 'AI가 한국어로 옮기고 있습니다'
    } · ${String(job.progress)}%`
  }
  if (engineOnline === false)
    return 'AI 제작이 잠시 쉬고 있습니다. 다시 시작되면 만들고 알림을 보냅니다.'
  return job.ahead === 0
    ? 'AI가 곧 시작합니다. 완성되면 알림을 보냅니다.'
    : `앞에 ${String(job.ahead)}개 영상이 있습니다. 완성되면 알림을 보냅니다.`
}
