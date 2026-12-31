'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import {
  HOME,
  placeSearch,
  readPlace,
  type SubtitlePlace,
} from './subtitle-place'

export interface PlaceControl {
  readonly place: SubtitlePlace
  readonly go: (next: SubtitlePlace) => void
  /** 지금 자리를 남기지 않고 옮긴다. 뒤로 가면 다 쓴 화면이 나오지 않게 한다. */
  readonly swap: (next: SubtitlePlace) => void
  readonly back: () => void
}

export function useSubtitlePlace(initial: SubtitlePlace): PlaceControl {
  const [place, setPlace] = useState(initial)
  /** 이 화면 안에서 들어온 깊이. 0이면 밖에서 바로 열었다. */
  const depth = useRef(0)

  useEffect(() => {
    const onPop = (): void => {
      depth.current = Math.max(0, depth.current - 1)
      setPlace(readPlace(window.location.search))
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
    }
  }, [])

  const write = useCallback(
    (next: SubtitlePlace, how: 'pushState' | 'replaceState'): void => {
      window.history[how](
        null,
        '',
        window.location.pathname + placeSearch(next),
      )
      setPlace(next)
    },
    [],
  )
  const go = useCallback(
    (next: SubtitlePlace): void => {
      depth.current += 1
      write(next, 'pushState')
    },
    [write],
  )
  const swap = useCallback(
    (next: SubtitlePlace): void => {
      write(next, 'replaceState')
    },
    [write],
  )
  const back = useCallback((): void => {
    if (depth.current > 0) window.history.back()
    else write(HOME, 'replaceState')
  }, [write])

  return { place, go, swap, back }
}
