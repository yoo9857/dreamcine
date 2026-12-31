'use client'

import { useCallback, useState } from 'react'

import { readApiError } from '@/src/lib/error-messages'

export interface SubtitleSend {
  readonly busy: boolean
  readonly error: string | null
  readonly clear: () => void
  /** 보내고 돌아온 내용을 준다. 실패하면 까닭을 `error` 에 남기고 undefined. */
  readonly send: (
    method: 'POST' | 'PATCH' | 'DELETE',
    url: string,
    body?: object,
  ) => Promise<{ readonly payload: unknown } | undefined>
}

const NETWORK_TEXT = '네트워크 연결을 확인한 뒤 다시 시도해 주세요.'

export async function sendSubtitle(
  method: string,
  url: string,
  body?: object,
): Promise<{ readonly payload: unknown } | string> {
  try {
    const response = await fetch(url, {
      method,
      ...(body === undefined
        ? {}
        : {
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          }),
    })
    const payload: unknown = await response.json().catch(() => null)
    return response.ok
      ? { payload }
      : (readApiError(payload)?.message ??
          '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.')
  } catch {
    return NETWORK_TEXT
  }
}

export function useSubtitleSend(): SubtitleSend {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const clear = useCallback((): void => {
    setError(null)
  }, [])
  const send = useCallback<SubtitleSend['send']>(async (method, url, body) => {
    setBusy(true)
    setError(null)
    const result = await sendSubtitle(method, url, body)
    setBusy(false)
    if (typeof result !== 'string') return result
    setError(result)
    return undefined
  }, [])
  return { busy, error, clear, send }
}
