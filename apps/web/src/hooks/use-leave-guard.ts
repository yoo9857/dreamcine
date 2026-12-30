'use client'

import { useEffect } from 'react'

/**
 * 메뉴를 누르면 화면만 바뀌고 전송은 조용히 끊긴다. 보내는 동안에는 주소를
 * 새로 열어 브라우저가 "나가시겠어요?" 를 묻게 한다. 엔진은 바이트가 나가기
 * 시작한 뒤부터 묻는다. 파일을 고르고 그때까지의 짧은 틈도 여기서 막는다.
 */
export function useLeaveGuard(sending: boolean): void {
  useEffect(() => {
    if (!sending) return
    const leave = (event: MouseEvent): void => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey) return
      if (!(event.target instanceof Element)) return
      const link = event.target.closest('a[href]')
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank')
        return
      event.preventDefault()
      event.stopPropagation()
      window.location.assign(link.href)
    }
    const warn = (event: BeforeUnloadEvent): void => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', leave, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', leave, true)
    }
  }, [sending])
}
