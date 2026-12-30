'use client'

import { LIMITS } from '@aidream/core'
import { Check, Minus, Play, Plus, Trash2 } from 'lucide-react'
import React, {
  memo,
  useEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react'

import {
  CHECK_TEXT,
  clockTenths,
  PROBLEM_TEXT,
  type DraftCue,
  type DraftProblem,
} from './subtitle-draft'

const STEP_MS = 100

export interface SubtitleRowActions {
  readonly onOpen: (id: string) => void
  readonly onClose: () => void
  readonly onPlay: (id: string) => void
  readonly onNext: (id: string) => void
  readonly onKeep: (id: string) => void
  readonly onRemove: (id: string) => void
  readonly onChange: (
    id: string,
    patch: Partial<Pick<DraftCue, 'startMs' | 'endMs' | 'text' | 'check'>>,
  ) => void
}

function Nudge({
  label,
  value,
  onChange,
}: {
  readonly label: string
  readonly value: number
  readonly onChange: (value: number) => void
}): ReactNode {
  return (
    <span className="studio-subtitle-nudge">
      <button
        type="button"
        aria-label={`${label} 0.1초 앞으로`}
        onClick={() => {
          onChange(Math.max(0, value - STEP_MS))
        }}
      >
        <Minus aria-hidden="true" />
      </button>
      <span>
        {label} {clockTenths(value)}
      </span>
      <button
        type="button"
        aria-label={`${label} 0.1초 뒤로`}
        onClick={() => {
          onChange(value + STEP_MS)
        }}
      >
        <Plus aria-hidden="true" />
      </button>
    </span>
  )
}

/** 펼친 한 줄. 글자, 시각, 지우기가 모두 이 안에 있다. */
function OpenRow({
  cue,
  originalLanguage,
  actions,
}: {
  readonly cue: DraftCue
  readonly originalLanguage: string | undefined
  readonly actions: SubtitleRowActions
}): ReactNode {
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    // 손가락으로 연 줄에 바로 글자판을 띄우면 화면 절반이 가려진다.
    if (!window.matchMedia('(pointer: fine)').matches) return
    const target = field.current
    target?.focus({ preventScroll: true })
    target?.setSelectionRange(target.value.length, target.value.length)
  }, [])
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') actions.onClose()
    else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey))
      actions.onNext(cue.id)
    else return
    event.preventDefault()
  }
  return (
    <div className="studio-subtitle-open">
      <textarea
        ref={field}
        aria-label={`${clockTenths(cue.startMs)} 자막`}
        rows={Math.max(2, cue.text.split('\n').length)}
        maxLength={LIMITS.SUBTITLE_CUE_MAX_LEN}
        value={cue.text}
        placeholder="자막을 입력하세요"
        onKeyDown={onKeyDown}
        onChange={(event) => {
          // 사람이 고친 문장은 확인이 끝난 문장이다.
          actions.onChange(cue.id, {
            text: event.target.value,
            check: undefined,
          })
        }}
      />
      {cue.original === null ? null : (
        <small lang={originalLanguage}>{cue.original}</small>
      )}
      {cue.check === undefined ? null : (
        <div className="studio-subtitle-check">
          <span>{CHECK_TEXT[cue.check]}</span>
          <button
            type="button"
            onClick={() => {
              actions.onKeep(cue.id)
            }}
          >
            <Check aria-hidden="true" /> 이대로 두기
          </button>
        </div>
      )}
      <div className="studio-subtitle-timing">
        <Nudge
          label="시작"
          value={cue.startMs}
          onChange={(startMs) => {
            actions.onChange(cue.id, { startMs })
          }}
        />
        <Nudge
          label="끝"
          value={cue.endMs}
          onChange={(endMs) => {
            actions.onChange(cue.id, { endMs })
          }}
        />
        <button
          type="button"
          className="studio-subtitle-remove"
          aria-label={`${clockTenths(cue.startMs)} 자막 지우기`}
          onClick={() => {
            actions.onRemove(cue.id)
          }}
        >
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export const SubtitleRow = memo(function SubtitleRow({
  cue,
  open,
  playing,
  problem,
  originalLanguage,
  actions,
}: {
  readonly cue: DraftCue
  readonly open: boolean
  readonly playing: boolean
  readonly problem: DraftProblem | null
  readonly originalLanguage: string | undefined
  readonly actions: SubtitleRowActions
}): ReactNode {
  const closed = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    // 닫으면 글자 칸이 사라져 초점도 사라진다. 키보드로 이어 갈 자리를 남긴다.
    if (wasOpen.current && !open && document.activeElement === document.body)
      closed.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open])
  return (
    <li
      className="studio-subtitle-row"
      data-cue={cue.id}
      data-open={open}
      data-playing={playing}
      data-problem={problem !== null}
    >
      <button
        type="button"
        className="studio-subtitle-seek"
        aria-label={`${clockTenths(cue.startMs)} 문장 듣기`}
        onClick={() => {
          actions.onPlay(cue.id)
        }}
      >
        <Play aria-hidden="true" />
        {clockTenths(cue.startMs)}
      </button>
      {open ? (
        <OpenRow
          cue={cue}
          originalLanguage={originalLanguage}
          actions={actions}
        />
      ) : (
        <button
          ref={closed}
          type="button"
          className="studio-subtitle-text"
          aria-expanded={false}
          onClick={() => {
            actions.onOpen(cue.id)
          }}
        >
          <span>{cue.text}</span>
          {cue.original === null ? null : (
            <small lang={originalLanguage}>{cue.original}</small>
          )}
          {cue.check === undefined ? null : <em>{CHECK_TEXT[cue.check]}</em>}
        </button>
      )}
      {problem === null ? null : <p role="alert">{PROBLEM_TEXT[problem]}</p>}
    </li>
  )
})
