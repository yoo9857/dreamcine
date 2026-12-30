'use client'

import { ERROR_CODES, type ErrorCode } from '@aidream/core'
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useState, type ReactNode } from 'react'

import { useLeaveGuard } from '@/src/hooks/use-leave-guard'
import { isSameFile, readSavedSession, useUpload } from '@/src/hooks/use-upload'
import { staticMessageFor } from '@/src/lib/error-messages'
import type { StudioAssetOption } from '@/src/services/studio/get-studio-dashboard'

import styles from './works.module.css'

const ACCEPT = '.mp4,.m4v,.mov,.mkv,.webm,video/mp4,video/quicktime,video/webm'

function messageFor(code: string | null): string {
  const known = ERROR_CODES.find((item): item is ErrorCode => item === code)
  return staticMessageFor(known ?? 'E_INTERNAL')
}

/**
 * 영상 바꾸기.
 *
 * 새 파일을 고르면 그 자리에서 올리고, 변환이 끝난 뒤에야 바꿔 끼운다.
 * 그 전에 바꾸면 공개 중인 작품이 재생되지 않는 시간이 생긴다. 도중에
 * 나가면 다 올라간 파일은 "올려 둔 영상" 으로 남아 여기서 고를 수 있다.
 */
export function ReplaceVideoField({
  episodeId,
  assetId,
  availableAssets,
  onBusy,
}: {
  readonly episodeId: string
  readonly assetId: string | null
  readonly availableAssets: readonly StudioAssetOption[]
  /** 새 영상을 준비하는 동안 참. 폼을 닫으면 전송이 끊긴다. */
  readonly onBusy?: (busy: boolean) => void
}): ReactNode {
  const router = useRouter()
  const upload = useUpload()
  const { state } = upload
  const inputRef = useRef<HTMLInputElement>(null)
  const sent = useRef<string | undefined>(undefined)
  // 엔진은 다른 화면에서 올리던 영상도 되살린다. 여기서 고른 파일이 있을
  // 때만 그 상태를 믿는다.
  const [file, setFile] = useState<File | null>(null)
  const [swapped, setSwapped] = useState<string>()
  const [failed, setFailed] = useState(false)
  const current = swapped ?? assetId

  const broken =
    file !== null && (state.phase === 'error' || state.phase === 'resumable')
  const running = file !== null && !broken && !failed
  useLeaveGuard(running && state.assetId === null)
  useEffect(() => {
    onBusy?.(running)
  }, [onBusy, running])

  const swap = async (next: string): Promise<void> => {
    setFailed(false)
    const response = await fetch(`/api/episodes/${episodeId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ assetId: next }),
    }).catch(() => null)
    if (response?.ok !== true) {
      setFailed(true)
      return
    }
    setSwapped(next)
    setFile(null)
    router.refresh()
  }
  const ready = file !== null && state.phase === 'ready' ? state.assetId : null
  useEffect(() => {
    if (ready === null || sent.current === ready) return
    sent.current = ready
    void swap(ready)
  }, [ready])

  const choose = async (next: File | undefined): Promise<void> => {
    if (next === undefined) return
    setSwapped(undefined)
    setFailed(false)
    // 다른 파일을 올리다 만 기록에 이어 붙이면 실패한다.
    const saved = readSavedSession()
    if (saved !== null && !isSameFile(saved, next)) await upload.abort()
    setFile(next)
    await upload.start(next)
  }

  const sending = running && state.assetId === null
  const percent = Math.floor(sending ? state.progress : state.transcodeProgress)
  return (
    <div className={styles.video} role="group" aria-label="영상">
      <span>영상</span>
      {running ? (
        <>
          <p role="status">
            {sending ? '새 영상을 올리는 중' : '변환하는 중'} {percent}%
          </p>
          <progress
            max={100}
            value={percent}
            aria-label={sending ? '올린 정도' : '변환한 정도'}
          />
          <small>
            다 되면 자동으로 바뀌어요. 그때까지는 지금 영상이 보여요.
          </small>
          {sending ? (
            <button
              type="button"
              onClick={() => {
                setFile(null)
                void upload.abort()
              }}
            >
              그만두기
            </button>
          ) : null}
        </>
      ) : broken || failed ? (
        <>
          <p role="alert">
            {failed
              ? '영상을 바꾸지 못했어요.'
              : state.phase === 'resumable'
                ? '연결이 끊겼어요.'
                : messageFor(state.errorCode)}
          </p>
          <button
            type="button"
            onClick={() => {
              if (failed && state.assetId !== null) void swap(state.assetId)
              else void upload.retry()
            }}
          >
            다시 하기
          </button>
          <button
            type="button"
            onClick={() => {
              setFailed(false)
              setFile(null)
            }}
          >
            그만두기
          </button>
        </>
      ) : (
        <>
          {availableAssets.length === 0 ? null : (
            <select
              key={current ?? ''}
              name="assetId"
              aria-label="올려 둔 영상에서 고르기"
              defaultValue={current ?? ''}
            >
              <option value={current ?? ''}>
                {current === null ? '영상 없음' : '지금 영상 그대로'}
              </option>
              {availableAssets
                .filter((asset) => asset.id !== current)
                .map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.fileName}
                  </option>
                ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => {
              inputRef.current?.click()
            }}
          >
            {current === null ? '영상 올리기' : '새 파일로 바꾸기'}
          </button>
          {swapped === undefined ? null : (
            <p role="status">새 영상으로 바꿨어요.</p>
          )}
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={ACCEPT}
        aria-label="바꿀 영상 파일"
        onChange={(event) => {
          void choose(event.currentTarget.files?.[0])
          event.currentTarget.value = ''
        }}
      />
    </div>
  )
}
