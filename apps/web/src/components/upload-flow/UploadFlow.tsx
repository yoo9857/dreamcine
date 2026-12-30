'use client'

import React, {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
} from 'react'

import { useLeaveGuard } from '@/src/hooks/use-leave-guard'

import { ReleaseCard } from './ReleaseCard'
import { StatusLine } from './StatusLine'
import { TitleCard } from './TitleCard'
import { ToolsCard } from './ToolsCard'
import type { SeriesOption } from './types'
import styles from './upload-flow.module.css'
import { useReleaseFlow } from './use-release-flow'
import { VideoCard } from './VideoCard'

const ACCEPT = '.mp4,.m4v,.mov,.mkv,.webm,video/mp4,video/quicktime,video/webm'

const STEPS = ['영상', '제목', 'AI 도구', '공개'] as const
const VIDEO = 0
const TITLE = 1
const TOOLS = 2
const RELEASE = 3

/**
 * 올리기의 전부. 카드 한 장이 한 가지만 묻는다.
 *
 * 이미 답을 아는 카드는 건너뛴다 — AI 도구는 지난번에 고른 것이 채워져
 * 있으면 묻지 않고, 담을 곳·등급·태그는 기본값으로 두고 마지막 카드에서
 * 원할 때만 고친다.
 */
export function UploadFlow({
  maxBytes,
  maxDurationSec,
  works,
  startSeriesId,
}: {
  readonly maxBytes: number
  readonly maxDurationSec: number
  readonly works: readonly SeriesOption[]
  readonly startSeriesId?: string | undefined
}): ReactNode {
  const flow = useReleaseFlow(maxBytes, maxDurationSec, startSeriesId)
  const { state } = flow.upload
  const inputRef = useRef<HTMLInputElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const [asked, setAsked] = useState<number>(VIDEO)
  const [furthest, setFurthest] = useState<number>(VIDEO)
  const [dragging, setDragging] = useState(false)

  // 지난번에 올려 두고 정보를 안 쓴 영상이 있으면 제목부터 이어간다.
  const recovered = flow.file === null && state.assetId !== null
  // 영상이 막히면 무엇을 쓰고 있었든 영상 카드로 돌아온다.
  const blocked = flow.failure !== undefined && flow.released === undefined
  const step = blocked
    ? VIDEO
    : recovered && asked === VIDEO && furthest === VIDEO
      ? TITLE
      : asked
  const finished = flow.decision !== undefined && !blocked

  const go = (next: number): void => {
    setAsked(next)
    setFurthest((current) => Math.max(current, next, TITLE))
  }
  const hasTools = flow.draft.tools.length > 0

  useLeaveGuard(
    flow.file !== null && state.assetId === null && flow.failure === undefined,
  )

  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    railRef.current
      ?.querySelector<HTMLElement>(`[data-card="${String(step)}"] h2`)
      ?.focus({ preventScroll: true })
  }, [step, finished])

  const openPicker = (): void => {
    inputRef.current?.click()
  }
  const accept = (file: File | null | undefined): void => {
    if (!flow.choose(file)) return
    // 다른 영상으로 바꾼 것이면 이미 쓴 카드를 다시 거치지 않는다.
    go(Math.max(furthest, TITLE))
  }
  const drop = (event: DragEvent): void => {
    event.preventDefault()
    setDragging(false)
    if (!finished) accept(event.dataTransfer.files[0])
  }

  return (
    <main
      className={styles.page}
      data-dragging={dragging}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragging(false)
      }}
      onDrop={drop}
    >
      <header className={styles.bar}>
        <nav aria-label="올리는 순서">
          <h1 className={styles.srOnly}>영상 올리기</h1>
          <ol className={styles.steps}>
            {STEPS.map((label, index) => (
              <li key={label}>
                <button
                  type="button"
                  aria-current={step === index ? 'step' : undefined}
                  disabled={
                    finished ||
                    blocked ||
                    index > furthest ||
                    (index === VIDEO && recovered)
                  }
                  onClick={() => {
                    go(index)
                  }}
                >
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className={styles.srOnly}
        tabIndex={-1}
        aria-label="올릴 영상"
        onChange={(event) => {
          accept(event.currentTarget.files?.[0])
          event.currentTarget.value = ''
        }}
      />

      <div className={styles.stage}>
        <div
          ref={railRef}
          className={styles.rail}
          data-finished={finished}
          style={{ '--step': step } as CSSProperties}
        >
          {STEPS.map((label, index) => (
            <section
              key={label}
              className={styles.card}
              data-card={index}
              data-active={step === index}
              aria-label={label}
              inert={step !== index}
            >
              {index === VIDEO ? (
                <VideoCard
                  flow={flow}
                  maxBytes={maxBytes}
                  maxDurationSec={maxDurationSec}
                  onPick={openPicker}
                  onNext={() => {
                    go(TITLE)
                  }}
                />
              ) : index === TITLE ? (
                <TitleCard
                  flow={flow}
                  onBack={() => {
                    go(VIDEO)
                  }}
                  onNext={() => {
                    go(hasTools ? RELEASE : TOOLS)
                  }}
                />
              ) : index === TOOLS ? (
                <ToolsCard
                  flow={flow}
                  onBack={() => {
                    go(TITLE)
                  }}
                  onNext={() => {
                    go(RELEASE)
                  }}
                />
              ) : (
                <ReleaseCard
                  flow={flow}
                  works={works}
                  finished={finished}
                  onEditTitle={() => {
                    go(TITLE)
                  }}
                  onEditTools={() => {
                    go(TOOLS)
                  }}
                />
              )}
            </section>
          ))}
        </div>
      </div>

      <StatusLine
        state={state}
        hidden={
          (flow.file === null && !recovered) || flow.failure !== undefined
        }
        onResume={() => {
          if (flow.file === null) openPicker()
          else void flow.upload.resume()
        }}
      />
    </main>
  )
}
