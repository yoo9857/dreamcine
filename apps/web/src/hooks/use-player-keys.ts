'use client'

import { useEffect, useRef } from 'react'

import type { PlayerEngine } from '@/src/components/player/engine/player-engine'
import { isEditable } from './use-player'

export const SKIP_SEC = 10
const VOLUME_STEP = 0.1
const RATE_STEP = 0.25

/** 글쇠나 손짓으로 한 일. 화면에 잠깐 보여 준다. */
export type PlayerDeed =
  | { readonly kind: 'skip'; readonly seconds: number }
  | { readonly kind: 'volume' }
  | { readonly kind: 'rate' }
  | { readonly kind: 'play' }
  | { readonly kind: 'pause' }

const ARROWS = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown'])

/** 재생 막대를 만진 뒤에도 단축키가 들어야 한다. 음량 막대의 화살표만 남겨 둔다. */
function belongsToField(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLInputElement) || target.type !== 'range')
    return isEditable(target)
  return ARROWS.has(key) && target.dataset.player !== 'timeline'
}

/**
 * 버튼 위의 스페이스는 그 버튼을 누르는 키다. 다만 재생기 안의 버튼을 마우스로
 * 누른 뒤라면, 이어서 누른 스페이스는 재생과 멈춤을 뜻한다.
 */
function pressesButton(
  target: EventTarget | null,
  key: string,
  shell: Element | null,
): boolean {
  if (key !== ' ' || !(target instanceof Element)) return false
  const button = target.closest('button, a, summary, [role="menuitem"]')
  if (button === null) return false
  return shell?.contains(button) !== true || button.matches(':focus-visible')
}

function perform(
  engine: PlayerEngine,
  video: HTMLVideoElement,
  key: string,
): PlayerDeed | 'quiet' | null {
  switch (key) {
    case ' ':
    case 'k': {
      const kind = engine.isPlaying() ? 'pause' : 'play'
      void engine.togglePlayback()
      return { kind }
    }
    case 'arrowleft':
    case 'j':
      engine.seekBy(-SKIP_SEC)
      return { kind: 'skip', seconds: -SKIP_SEC }
    case 'arrowright':
    case 'l':
      engine.seekBy(SKIP_SEC)
      return { kind: 'skip', seconds: SKIP_SEC }
    case 'arrowup':
      engine.setVolume(video.volume + VOLUME_STEP)
      return { kind: 'volume' }
    case 'arrowdown':
      engine.setVolume(video.volume - VOLUME_STEP)
      return { kind: 'volume' }
    case 'm':
      engine.toggleMuted()
      return { kind: 'volume' }
    case 'f':
      void engine.toggleFullscreen()
      return 'quiet'
    case ',':
      engine.setPlaybackRate(video.playbackRate - RATE_STEP)
      return { kind: 'rate' }
    case '.':
      engine.setPlaybackRate(video.playbackRate + RATE_STEP)
      return { kind: 'rate' }
    default:
      if (!/^[0-9]$/u.test(key)) return null
      engine.seekToTenth(Number(key))
      return 'quiet'
  }
}

export function usePlayerKeys(
  engine: PlayerEngine,
  video: HTMLVideoElement | null,
  onDeed: (deed: PlayerDeed) => void,
): void {
  const latest = useRef(onDeed)
  latest.current = onDeed
  useEffect(() => {
    if (video === null) return
    const onKeyDown = (event: KeyboardEvent): void => {
      // Ctrl+F 는 찾기, Ctrl+0 은 확대 초기화다. 브라우저의 것을 빼앗지 않는다.
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return
      const key = event.key.toLowerCase()
      if (
        belongsToField(event.target, key) ||
        pressesButton(event.target, key, video.parentElement)
      )
        return
      const deed = perform(engine, video, key)
      if (deed === null) return
      event.preventDefault()
      if (deed !== 'quiet') latest.current(deed)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [engine, video])
}
