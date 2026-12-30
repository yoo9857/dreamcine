'use client'

import { useRouter } from 'next/navigation'
import React, { useState, type ReactNode } from 'react'

import { continueUpload } from '@/src/components/upload-flow/saved-draft'
import type { StudioLooseVideo } from '@/src/services/studio/get-studio-works'

import { isConverting } from './EpisodeState'
import { VideoCover } from './VideoCover'
import styles from './works.module.css'

/** 올렸지만 제목을 쓰지 않고 나간 영상. 여기서 이어서 끝낸다. */
export function LooseVideoRow({
  video,
}: {
  readonly video: StudioLooseVideo
}): ReactNode {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const failed = video.status === 'FAILED'
  const converting = isConverting({ assetStatus: video.status })

  const retry = async (): Promise<void> => {
    setBusy(true)
    setError(false)
    const response = await fetch(`/api/assets/${video.assetId}/retry`, {
      method: 'POST',
    }).catch(() => null)
    setBusy(false)
    if (response?.ok === true) router.refresh()
    else setError(true)
  }

  return (
    <li className={styles.row} data-loose="true">
      <VideoCover url={video.coverUrl} durationSec={video.durationSec} />
      <div className={styles.main}>
        <h2>{video.fileName}</h2>
        <p>
          {error
            ? '다시 시작하지 못했어요. 잠시 후 다시 해주세요.'
            : failed
              ? '변환하지 못했어요.'
              : converting
                ? '변환하고 있어요. 제목은 지금 써도 돼요.'
                : '아직 제목을 쓰지 않았어요.'}
        </p>
      </div>
      <div className={styles.actions}>
        {failed ? (
          <button type="button" disabled={busy} onClick={() => void retry()}>
            다시 변환하기
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              continueUpload(video)
              window.location.assign('/upload')
            }}
          >
            이어서 쓰기
          </button>
        )}
      </div>
    </li>
  )
}
