'use client'

import type { WorkType } from '@aidream/core'
import { useRouter } from 'next/navigation'
import React, { useRef, useState, type ReactNode } from 'react'

import { cropPoster } from './crop-poster'
import styles from './works.module.css'

/** 회차 표지 바꾸기. 지금 표지는 이 줄의 왼쪽에 이미 보인다. */
export function EpisodeCoverField({
  episodeId,
  workType,
}: {
  readonly episodeId: string
  readonly workType: WorkType
}): ReactNode {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>(
    'idle',
  )

  const change = async (file: File | undefined): Promise<void> => {
    if (file === undefined) return
    setState('busy')
    try {
      const image = await cropPoster(file, workType === 'SHORT_FORM')
      const response = await fetch(`/api/episodes/${episodeId}/cover`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image }),
      })
      if (!response.ok) throw new Error('upload failed')
      setState('done')
      router.refresh()
    } catch {
      setState('failed')
    }
  }

  return (
    <div className={styles.video} role="group" aria-label="표지">
      <span>표지</span>
      <button
        type="button"
        disabled={state === 'busy'}
        onClick={() => {
          inputRef.current?.click()
        }}
      >
        {state === 'busy' ? '저장하는 중' : '그림 파일로 바꾸기'}
      </button>
      {state === 'done' ? <p role="status">표지를 바꿨어요.</p> : null}
      {state === 'failed' ? (
        <p role="alert">
          표지를 저장하지 못했어요. JPG, PNG, WebP 그림만 쓸 수 있어요.
        </p>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        aria-label="표지 그림 파일"
        onChange={(event) => {
          void change(event.currentTarget.files?.[0])
          event.currentTarget.value = ''
        }}
      />
    </div>
  )
}
