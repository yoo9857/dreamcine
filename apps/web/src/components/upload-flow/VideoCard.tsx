import React, { type ReactNode } from 'react'

import styles from './upload-flow.module.css'
import { sizeLabel, type ReleaseFlow } from './use-release-flow'

/** 1. 영상을 고른다. 고르면 곧바로 다음 카드로 간다. */
export function VideoCard({
  flow,
  maxBytes,
  maxDurationSec,
  onPick,
  onNext,
}: {
  readonly flow: ReleaseFlow
  readonly maxBytes: number
  readonly maxDurationSec: number
  readonly onPick: () => void
  readonly onNext: () => void
}): ReactNode {
  const { failure, file, pickError, source, upload } = flow

  if (file === null && failure === undefined) {
    return (
      <div className={styles.pick}>
        <h2 tabIndex={-1}>영상을 올려주세요</h2>
        <p role={pickError === undefined ? undefined : 'alert'}>
          {pickError ??
            `소리가 있는 영상, ${sizeLabel(maxBytes)}·${String(Math.round(maxDurationSec / 60))}분까지 돼요.`}
        </p>
        <button type="button" className={styles.primaryButton} onClick={onPick}>
          영상 고르기
        </button>
      </div>
    )
  }

  const retryable = upload.state.phase === 'error'
  return (
    <div className={styles.split}>
      <div className={styles.media}>
        <div className={styles.screen} data-portrait={flow.portrait}>
          {source === undefined || flow.previewFailed ? (
            <p>이 형식은 미리 볼 수 없어요.</p>
          ) : (
            <video src={source} controls playsInline preload="metadata" />
          )}
        </div>
        <div className={styles.caption}>
          <p>{file?.name}</p>
        </div>
      </div>
      <div className={styles.ask}>
        <div>
          <h2 tabIndex={-1}>
            {failure === undefined ? '이 영상이 맞나요' : '올리지 못했어요'}
          </h2>
          {failure === undefined ? null : <p role="alert">{failure}</p>}
        </div>
        <div className={styles.actions}>
          {failure === undefined ? (
            <>
              <button
                type="button"
                className={styles.textButton}
                onClick={onPick}
              >
                다른 영상 고르기
              </button>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={onNext}
              >
                다음
              </button>
            </>
          ) : (
            <>
              {retryable ? (
                <button
                  type="button"
                  className={styles.textButton}
                  onClick={() => {
                    void upload.retry()
                  }}
                >
                  다시 하기
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                className={styles.primaryButton}
                onClick={onPick}
              >
                다른 영상 고르기
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
