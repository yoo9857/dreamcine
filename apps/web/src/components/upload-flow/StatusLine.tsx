import React, { type ReactNode } from 'react'

import type { UploadState } from '@/src/hooks/use-upload'

import styles from './upload-flow.module.css'

function remaining(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return ''
  if (seconds < 60) return '1분 안에 끝나요'
  return `약 ${String(Math.ceil(seconds / 60))}분 남았어요`
}

function describe(state: UploadState): {
  readonly label: string
  readonly percent: number
  readonly note: string
} {
  switch (state.phase) {
    case 'uploading':
      return {
        label: `올라가는 중 ${String(Math.floor(state.progress))}%`,
        percent: state.progress,
        note: remaining(state.etaSec),
      }
    case 'completing':
      return { label: '다 올라갔어요', percent: 100, note: '' }
    case 'transcoding':
      return {
        label: `변환 중 ${String(Math.floor(state.transcodeProgress))}%`,
        percent: state.transcodeProgress,
        note: '다 올라갔어요',
      }
    case 'ready':
      return { label: '영상이 준비됐어요', percent: 100, note: '' }
    case 'paused':
    case 'resumable':
      return { label: '멈췄어요', percent: state.progress, note: '' }
    case 'idle':
    case 'validating':
    case 'creating':
    case 'error':
      return { label: '올릴 준비 중', percent: 0, note: '' }
  }
}

/** 어느 카드에 있든 전송 상태를 한 줄로 보여준다. */
export function StatusLine({
  state,
  hidden,
  onResume,
}: {
  readonly state: UploadState
  readonly hidden: boolean
  readonly onResume: () => void
}): ReactNode {
  const { label, note, percent } = describe(state)
  const stopped = state.phase === 'paused' || state.phase === 'resumable'
  return (
    <footer className={styles.status} data-hidden={hidden}>
      {hidden ? null : (
        <>
          <progress max={100} value={percent} aria-label={label} />
          <div>
            <strong role="status">{label}</strong>
            {stopped ? (
              <button
                type="button"
                className={styles.textButton}
                onClick={onResume}
              >
                이어서 올리기
              </button>
            ) : (
              <span>{note}</span>
            )}
          </div>
        </>
      )}
    </footer>
  )
}
