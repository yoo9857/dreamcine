'use client'

import { useEffect, type RefObject } from 'react'

/**
 * 글자판이 올라오면 화면에 붙인 것들이 그 밑에 깔린다. 눈에 보이는 만큼만
 * 차지하게 높이를 맞춘다. 두 손가락으로 확대한 동안에는 건드리지 않는다.
 */
export function useVisibleArea(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const view = 'visualViewport' in window ? window.visualViewport : null
    if (view === null) return
    const fit = (): void => {
      if (ref.current === null || view.scale !== 1) return
      ref.current.style.height = `${String(view.height)}px`
      ref.current.style.top = `${String(view.offsetTop)}px`
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
    }
  }, [ref])
}
