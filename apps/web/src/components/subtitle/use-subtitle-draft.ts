'use client'

import type { SubtitleCue } from '@aidream/core'
import { useEffect, useReducer, useRef, type Dispatch } from 'react'

import { dropKept, writeKept } from './subtitle-keep'
import { originalOf, type DraftCue } from './subtitle-draft'

type Cues = readonly DraftCue[]

interface DraftStep {
  readonly cues: Cues
  /** 같은 문장에 이어서 친 글자는 한 번에 되돌린다. */
  readonly key: string | null
}

export interface DraftState {
  readonly cues: Cues | null
  /** 시청자가 보고 있는 문장들. `cues` 와 같은 배열이면 저장할 것이 없다. */
  readonly saved: Cues | null
  readonly past: readonly DraftStep[]
  readonly future: readonly Cues[]
}

export type DraftAction =
  | {
      readonly type: 'open'
      readonly saved: Cues
      /** 저장하지 않고 나갔던 문장들. */
      readonly kept: Cues | null
    }
  | {
      readonly type: 'edit'
      readonly id: string
      readonly patch: Partial<Omit<DraftCue, 'id' | 'original'>>
      /** 한 번 끌어서 옮긴 시각은 통째로 되돌린다. */
      readonly stroke?: number
    }
  /** 옆에 놓고 보는 자막을 바꾼다. 고친 것도 되돌릴 것도 그대로다. */
  | { readonly type: 'pair'; readonly originals: readonly SubtitleCue[] }
  | { readonly type: 'remove'; readonly id: string }
  | { readonly type: 'replace'; readonly cues: Cues }
  | { readonly type: 'undo' }
  | { readonly type: 'redo' }
  | { readonly type: 'saved'; readonly from: Cues; readonly sent: Cues }

const HISTORY_MAX = 100
const KEEP_DELAY_MS = 400

export const EMPTY_DRAFT: DraftState = {
  cues: null,
  saved: null,
  past: [],
  future: [],
}

function step(state: DraftState, cues: Cues, key: string | null): DraftState {
  if (state.cues === null) return state
  const last = state.past[state.past.length - 1]
  if (key !== null && last?.key === key) return { ...state, cues, future: [] }
  return {
    ...state,
    cues,
    future: [],
    past: [...state.past, { cues: state.cues, key }].slice(-HISTORY_MAX),
  }
}

/** 되돌리기 기록은 같은 문장과 배열을 나눠 쓴다. 한 번 바꾼 것은 다시 쓴다. */
function pairing(originals: readonly SubtitleCue[]): (cues: Cues) => Cues {
  const lists = new Map<Cues, Cues>()
  const paired = new Map<DraftCue, DraftCue>()
  const one = (cue: DraftCue): DraftCue => {
    const next = paired.get(cue) ?? {
      ...cue,
      original: originalOf(cue, originals),
    }
    paired.set(cue, next)
    return next
  }
  return (cues) => {
    const next = lists.get(cues) ?? cues.map(one)
    lists.set(cues, next)
    return next
  }
}

function changes(cue: DraftCue, patch: Partial<DraftCue>): boolean {
  return (Object.keys(patch) as (keyof DraftCue)[]).some(
    (field) => patch[field] !== cue[field],
  )
}

export function draftReducer(
  state: DraftState,
  action: DraftAction,
): DraftState {
  switch (action.type) {
    case 'open':
      return {
        cues: action.kept ?? action.saved,
        saved: action.saved,
        past: action.kept === null ? [] : [{ cues: action.saved, key: null }],
        future: [],
      }
    case 'edit': {
      const before = state.cues?.find((cue) => cue.id === action.id)
      // 막혀서 움직이지 못한 끌기는 고친 것이 아니다.
      if (before === undefined || !changes(before, action.patch)) return state
      return step(
        state,
        (state.cues ?? []).map((cue) =>
          cue.id === action.id ? { ...cue, ...action.patch } : cue,
        ),
        `${action.id}:${Object.keys(action.patch).join()}:${String(action.stroke ?? 0)}`,
      )
    }
    case 'pair': {
      const pair = pairing(action.originals)
      return {
        cues: state.cues === null ? null : pair(state.cues),
        saved: state.saved === null ? null : pair(state.saved),
        past: state.past.map((past) => ({ ...past, cues: pair(past.cues) })),
        future: state.future.map(pair),
      }
    }
    case 'remove':
      return step(
        state,
        (state.cues ?? []).filter((cue) => cue.id !== action.id),
        null,
      )
    case 'replace':
      return step(state, action.cues, null)
    case 'undo': {
      const last = state.past[state.past.length - 1]
      if (last === undefined || state.cues === null) return state
      return {
        ...state,
        cues: last.cues,
        past: state.past.slice(0, -1),
        future: [state.cues, ...state.future],
      }
    }
    case 'redo': {
      const [next, ...future] = state.future
      if (next === undefined || state.cues === null) return state
      return {
        ...state,
        cues: next,
        past: [...state.past, { cues: state.cues, key: null }],
        future,
      }
    }
    case 'saved':
      // 저장하는 사이에 더 고쳤으면 그 문장은 아직 저장되지 않은 것이다.
      return state.cues === action.from
        ? { ...state, cues: action.sent, saved: action.sent }
        : { ...state, saved: action.from }
  }
}

export function toCues(cues: Cues): readonly SubtitleCue[] {
  return cues.map(({ startMs, endMs, text, check }) => ({
    startMs,
    endMs,
    text,
    ...(check === undefined ? {} : { check }),
  }))
}

/**
 * 고치는 중인 문장과 되돌리기. 저장하지 않은 문장은 이 기기에 남겨 둔다 —
 * 휴대폰은 다른 앱에 다녀오기만 해도 페이지를 버린다.
 */
export function useSubtitleDraft(
  keepKey: string,
  version: number,
): readonly [DraftState, Dispatch<DraftAction>] {
  const [state, dispatch] = useReducer(draftReducer, EMPTY_DRAFT)
  const { cues, saved } = state
  const unwritten = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (cues === null) return
    if (cues === saved) {
      unwritten.current = null
      dropKept(keepKey)
      return
    }
    const write = (): void => {
      unwritten.current = null
      writeKept(keepKey, { version, cues: toCues(cues) })
    }
    unwritten.current = write
    const timer = setTimeout(write, KEEP_DELAY_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [cues, keepKey, saved, version])

  useEffect(() => {
    const flush = (): void => {
      unwritten.current?.()
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  return [state, dispatch]
}
