'use client'

import { LIMITS } from '@aidream/core'
import { Play } from 'lucide-react'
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
  isBlank,
  PROBLEM_TEXT,
  type DraftCue,
  type DraftProblem,
} from './subtitle-draft'

export interface SubtitleRowActions {
  readonly onOpen: (id: string) => void
  readonly onClose: () => void
  /** 다른 곳을 보다가 돌아왔으면 그 장면을 다시 보여 준다. */
  readonly onReturn: (id: string) => void
  readonly onPlay: (id: string) => void
  readonly onNext: (id: string) => void
  readonly onKeep: (id: string) => void
  readonly onSplit: (id: string, caret: number) => void
  readonly onJoin: (id: string) => void
  readonly onRemove: (id: string) => void
  readonly onChange: (
    id: string,
    patch: Partial<Pick<DraftCue, 'startMs' | 'endMs' | 'text' | 'check'>>,
  ) => void
}

/** 펼친 한 줄. 글자만 다룬다. 시각은 시간표에서 끌어 맞춘다. */
function OpenRow({
  cue,
  last,
  language,
  originalLanguage,
  actions,
}: {
  readonly cue: DraftCue
  readonly last: boolean
  readonly language: string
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
        lang={language}
        dir="auto"
        aria-label={`${clockTenths(cue.startMs)} 자막`}
        rows={Math.max(1, cue.text.split('\n').length)}
        maxLength={LIMITS.SUBTITLE_CUE_MAX_LEN}
        value={cue.text}
        placeholder="자막을 입력하세요"
        // 말투와 이름마다 붉은 줄이 그어져 고칠 곳처럼 보인다.
        spellCheck={false}
        onKeyDown={onKeyDown}
        onFocus={() => {
          actions.onReturn(cue.id)
        }}
        onChange={(event) => {
          // 사람이 고친 문장은 확인이 끝난 문장이다.
          actions.onChange(cue.id, {
            text: event.target.value,
            check: undefined,
          })
        }}
      />
      {cue.original === null ? null : (
        <small lang={originalLanguage} dir="auto">
          {cue.original}
        </small>
      )}
      {cue.check === undefined ? null : (
        <p className="studio-subtitle-check">{CHECK_TEXT[cue.check]}</p>
      )}
      <div className="studio-subtitle-acts">
        {cue.check === undefined ? (
          <button
            type="button"
            data-main="true"
            disabled={last}
            aria-label="다음 문장으로"
            onClick={() => {
              actions.onNext(cue.id)
            }}
          >
            다음
          </button>
        ) : (
          <button
            type="button"
            data-main="true"
            onClick={() => {
              actions.onKeep(cue.id)
            }}
          >
            이대로 두기
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            actions.onSplit(cue.id, field.current?.selectionStart ?? 0)
          }}
        >
          나누기
        </button>
        <button
          type="button"
          disabled={last}
          aria-label="다음 문장과 합치기"
          onClick={() => {
            actions.onJoin(cue.id)
          }}
        >
          합치기
        </button>
        <button
          type="button"
          aria-label={`${clockTenths(cue.startMs)} 자막 지우기`}
          onClick={() => {
            actions.onRemove(cue.id)
          }}
        >
          지우기
        </button>
      </div>
    </div>
  )
}

export const SubtitleRow = memo(function SubtitleRow({
  cue,
  last,
  open,
  playing,
  problem,
  language,
  originalLanguage,
  actions,
}: {
  readonly cue: DraftCue
  /** 뒤에 합칠 문장이 없다. */
  readonly last: boolean
  readonly open: boolean
  readonly playing: boolean
  readonly problem: DraftProblem | null
  readonly language: string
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
      data-check={cue.check !== undefined}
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
          last={last}
          language={language}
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
          {isBlank(cue) ? (
            <span data-blank="true">쓰지 않은 문장</span>
          ) : (
            <span lang={language} dir="auto">
              {cue.text}
            </span>
          )}
          {cue.original === null ? null : (
            <small lang={originalLanguage} dir="auto">
              {cue.original}
            </small>
          )}
          {cue.check === undefined ? null : (
            <em className="sr-only">확인할 문장</em>
          )}
        </button>
      )}
      {problem === null ? null : <p role="alert">{PROBLEM_TEXT[problem]}</p>}
    </li>
  )
})
