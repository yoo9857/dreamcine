'use client'

import { useEffect, useRef } from 'react'

import { isEditable } from '@/src/hooks/use-player'

import type { ClipPlayer } from './use-clip-player'

const STEP_SEC = 1

export interface EditorKeys {
  readonly video: HTMLVideoElement | null
  readonly clip: ClipPlayer
  readonly save: () => void
  readonly undo: () => void
  readonly redo: () => void
  /** 앞(-1)이나 뒤(1)의 문장을 연다. */
  readonly move: (step: -1 | 1) => void
  /** 지금 재생 위치에 새 문장을 넣는다. */
  readonly add: () => void
}

/** 버튼 위에서 스페이스와 엔터는 그 버튼을 누르는 글쇠다. */
function isOnButton(event: KeyboardEvent): boolean {
  return (
    event.target instanceof Element &&
    event.target.closest('button, a, [role="menu"]') !== null
  )
}

/** 글을 쓰는 중이 아닐 때의 글쇠. 다루었으면 참. */
function press(event: KeyboardEvent, keys: EditorKeys): boolean {
  const { add, clip, move, video } = keys
  switch (event.key) {
    case 'Enter':
      if (isOnButton(event)) return false
      add()
      return true
    case ' ':
      if (isOnButton(event)) return false
      if (clip.isPlaying()) clip.pause()
      else void video?.play().catch(() => undefined)
      return true
    case 'ArrowLeft':
    case 'ArrowRight':
      if (video === null) return false
      video.currentTime = Math.max(
        0,
        video.currentTime + (event.key === 'ArrowLeft' ? -STEP_SEC : STEP_SEC),
      )
      return true
    case 'ArrowUp':
      move(-1)
      return true
    case 'ArrowDown':
      move(1)
      return true
    default:
      return false
  }
}

export function useEditorKeys(keys: EditorKeys): void {
  const latest = useRef(keys)
  latest.current = keys
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.altKey) return
      // 되묻는 창이 떠 있으면 뒤의 문장을 건드리지 않는다.
      if (event.target instanceof Element && event.target.closest('dialog'))
        return
      const current = latest.current
      const pressed = event.key.toLowerCase()
      if (!event.ctrlKey && !event.metaKey) {
        if (isEditable(event.target) || !press(event, current)) return
      } else if (pressed === 's') current.save()
      // 글을 쓰는 중에는 브라우저의 되돌리기가 글자 단위로 더 잘 되돌린다.
      else if (isEditable(event.target)) return
      else if (pressed === 'y' || (pressed === 'z' && event.shiftKey))
        current.redo()
      else if (pressed === 'z') current.undo()
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])
}
