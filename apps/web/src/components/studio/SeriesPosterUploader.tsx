'use client'

import type { WorkType } from '@aidream/core'
import { Film } from 'lucide-react'
import React, {
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react'

import { cropPoster } from './crop-poster'
import styles from './works.module.css'

export function SeriesPosterUploader({
  seriesId,
  episodeId,
  workType,
  posterUrl,
}: {
  readonly seriesId: string
  /** 한 편짜리의 영상. 재생 화면의 표지도 같이 바꾼다. */
  readonly episodeId?: string | undefined
  readonly workType: WorkType
  readonly posterUrl?: string
}): ReactNode {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState(posterUrl)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const vertical = workType === 'SHORT_FORM'

  async function change(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    // 기다리는 동안 currentTarget 은 비워진다. 칸을 먼저 잡아 둔다.
    const input = event.currentTarget
    const file = input.files?.[0]
    if (file === undefined) return
    setBusy(true)
    setError('')
    try {
      const image = await cropPoster(file, vertical)
      setPreview(image)
      const send = (url: string): Promise<Response> =>
        fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ image }),
        })
      if (
        episodeId !== undefined &&
        !(await send(`/api/episodes/${episodeId}/cover`)).ok
      )
        throw new Error('upload failed')
      const response = await send(`/api/series/${seriesId}/poster`)
      if (!response.ok) throw new Error('upload failed')
      const result = (await response.json()) as { posterUrl?: string }
      if (result.posterUrl !== undefined) setPreview(result.posterUrl)
    } catch {
      setPreview(posterUrl)
      setError('표지를 저장하지 못했어요. JPG, PNG, WebP 그림만 쓸 수 있어요.')
    } finally {
      setBusy(false)
      input.value = ''
    }
  }

  return (
    <div className={styles.poster} data-vertical={vertical}>
      <span className={styles.cover}>
        {preview === undefined ? (
          <Film aria-hidden="true" />
        ) : (
          <img src={preview} alt="표지" />
        )}
      </span>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        aria-label="표지 고르기"
        onChange={(event) => void change(event)}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? '저장하는 중' : '표지 바꾸기'}
      </button>
      {error === '' ? null : <p role="alert">{error}</p>}
    </div>
  )
}
