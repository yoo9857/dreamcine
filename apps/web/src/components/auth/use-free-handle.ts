import { useEffect, useState } from 'react'

export interface FreeHandle {
  readonly handle: string
  readonly available: boolean
}

/** 확인에 실패해도 가입을 막지 않는다. 최종 판정은 가입 요청이 한다. */
export async function requestFreeHandle(
  wanted: string,
  signal?: AbortSignal,
): Promise<FreeHandle | null> {
  try {
    const response = await fetch(
      `/api/auth/handle?wanted=${encodeURIComponent(wanted)}`,
      signal === undefined ? {} : { signal },
    )
    return response.ok ? ((await response.json()) as FreeHandle) : null
  } catch {
    return null
  }
}

/** 입력이 잠깐 멈췄을 때만 묻는다. `null` 이면 묻지 않는다. */
export function useFreeHandle(wanted: string | null): FreeHandle | null {
  const [answer, setAnswer] = useState<
    (FreeHandle & { readonly wanted: string }) | null
  >(null)

  useEffect(() => {
    if (wanted === null) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void requestFreeHandle(wanted, controller.signal).then((free) => {
        if (free !== null && !controller.signal.aborted) {
          setAnswer({ ...free, wanted })
        }
      })
    }, 350)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [wanted])

  return answer?.wanted === wanted ? answer : null
}
