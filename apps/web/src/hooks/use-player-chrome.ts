'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react'

const HIDE_AFTER_MS = 2_600
const DOUBLE_TAP_MS = 320
/** 화면을 셋으로 나눠 양옆을 두 번 두드리면 건너뛴다. */
const SIDE = 0.36

export interface PlayerChromeOptions {
  readonly playing: boolean
  /** 메뉴를 열었거나 재생 막대를 끄는 동안에는 숨기지 않는다. */
  readonly held: boolean
  readonly onTogglePlayback: () => void
  readonly onSkip: (direction: 1 | -1) => void
}

export interface PlayerChrome {
  readonly visible: boolean
  readonly reveal: () => void
  readonly shell: {
    readonly onPointerDownCapture: (event: PointerEvent) => void
    readonly onPointerMove: (event: PointerEvent) => void
    readonly onPointerLeave: (event: PointerEvent) => void
    readonly onClickCapture: (event: MouseEvent<HTMLElement>) => void
    readonly onFocusCapture: () => void
  }
}

/**
 * 컨트롤을 언제 보이고 숨길지, 손가락과 마우스를 어떻게 다르게 볼지.
 *
 * 손가락에는 '올려놓기' 가 없다. 재생 중에 영상을 두드리면 멈추지 않고 컨트롤을
 * 부르거나 치우고, 양옆을 두 번 두드리면 건너뛴다. 마우스는 누르면 바로 멈춘다.
 */
export function usePlayerChrome(options: PlayerChromeOptions): PlayerChrome {
  const { playing, held } = options
  const latest = useRef(options)
  latest.current = options
  const [shown, setShown] = useState(true)
  const visible = shown || !playing || held
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** 마지막으로 누르기 시작한 순간의 사정. */
  const press = useRef({ byTouch: false, wasVisible: true })
  const lastTap = useRef({ at: 0, side: 0 })

  const clear = useCallback((): void => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }, [])
  const reveal = useCallback((): void => {
    setShown(true)
    clear()
    if (latest.current.playing && !latest.current.held)
      timer.current = setTimeout(() => {
        setShown(false)
      }, HIDE_AFTER_MS)
  }, [clear])

  useEffect(() => {
    reveal()
    return clear
  }, [clear, held, playing, reveal])

  const onTap = (event: MouseEvent<HTMLElement>): void => {
    const box = event.currentTarget.getBoundingClientRect()
    const across =
      box.width === 0 ? 0.5 : (event.clientX - box.left) / box.width
    const side = across < SIDE ? -1 : across > 1 - SIDE ? 1 : 0
    const again =
      side !== 0 &&
      side === lastTap.current.side &&
      event.timeStamp - lastTap.current.at < DOUBLE_TAP_MS
    lastTap.current = { at: event.timeStamp, side }
    if (again) {
      latest.current.onSkip(side)
      reveal()
    } else if (!playing) latest.current.onTogglePlayback()
    else if (press.current.wasVisible) {
      clear()
      setShown(false)
    } else reveal()
  }

  return {
    visible,
    reveal,
    shell: {
      onPointerDownCapture: (event) => {
        press.current = {
          byTouch: event.pointerType === 'touch',
          wasVisible: visible,
        }
        if (event.pointerType !== 'touch') reveal()
      },
      onPointerMove: (event) => {
        if (event.pointerType !== 'touch') reveal()
      },
      onPointerLeave: (event) => {
        // 손가락은 떼는 순간 '나갔다' 고 알린다. 그때 숨기면 누를 틈이 없다.
        if (event.pointerType === 'touch') return
        clear()
        setShown(false)
      },
      onClickCapture: (event) => {
        if (!press.current.byTouch) return
        const target = event.target as Element
        const onControl =
          target.closest('button, a, input, label, dialog') !== null
        if (onControl && press.current.wasVisible) {
          reveal()
          return
        }
        // 방금 나타난 버튼을 누른 것이 아니라 영상을 두드린 것이다.
        event.preventDefault()
        event.stopPropagation()
        onTap(event)
      },
      onFocusCapture: reveal,
    },
  }
}
