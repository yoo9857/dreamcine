'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

/**
 * 오류 경계의 "다시 시도".
 *
 * `reset()` 만 부르면 서버에서 난 오류는 저장된 결과를 다시 그릴 뿐이라 같은
 * 화면이 되풀이된다. 서버에 새로 요청한 뒤 경계를 푼다.
 */
export function useRetry(reset: () => void): {
  readonly pending: boolean
  readonly retry: () => void
} {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return {
    pending,
    retry: () => {
      startTransition(() => {
        router.refresh()
        reset()
      })
    },
  }
}
