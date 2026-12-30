import React, { useState, type ReactNode } from 'react'

import { CoverImage } from './CoverImage'
import styles from './upload-flow.module.css'
import type { ReleaseFlow } from './use-release-flow'

/** 2. 제목과 내용, 그리고 대표 장면. */
export function TitleCard({
  flow,
  onBack,
  onNext,
}: {
  readonly flow: ReleaseFlow
  readonly onBack: () => void
  readonly onNext: () => void
}): ReactNode {
  const [asked, setAsked] = useState(false)
  const empty = flow.draft.title.trim() === ''
  const invalid = asked && empty
  return (
    <form
      className={styles.split}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setAsked(true)
        if (empty) {
          event.currentTarget.querySelector('input')?.focus()
          return
        }
        onNext()
      }}
    >
      <div className={styles.media}>
        <CoverImage flow={flow} />
        {flow.frames.length === 0 &&
        flow.file !== null &&
        !flow.previewFailed ? (
          <div
            className={styles.frames}
            data-portrait={flow.portrait}
            aria-hidden="true"
          >
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <span key={index} />
            ))}
          </div>
        ) : flow.frames.length < 2 ? null : (
          <fieldset className={styles.frames} data-portrait={flow.portrait}>
            <legend className={styles.srOnly}>대표 장면</legend>
            {flow.frames.map((frame, index) => (
              <button
                key={frame.slice(-48) + String(index)}
                type="button"
                aria-label={`${String(index + 1)}번째 장면`}
                aria-pressed={flow.cover === index}
                onClick={() => {
                  flow.setCover(index)
                }}
              >
                <img src={frame} alt="" />
              </button>
            ))}
          </fieldset>
        )}
      </div>
      <div className={styles.ask}>
        <div>
          <h2 tabIndex={-1}>제목과 내용을 써주세요</h2>
          <label className={styles.line} data-invalid={invalid}>
            <span className={styles.srOnly}>제목</span>
            <input
              name="title"
              value={flow.draft.title}
              maxLength={160}
              placeholder="제목"
              autoComplete="off"
              enterKeyHint="next"
              aria-invalid={invalid}
              onChange={(event) => {
                flow.setDraft({ title: event.currentTarget.value })
              }}
            />
          </label>
          <label className={styles.line}>
            <span className={styles.srOnly}>내용</span>
            <textarea
              name="description"
              value={flow.draft.description}
              maxLength={2000}
              placeholder="내용. 비워도 돼요."
              onChange={(event) => {
                flow.setDraft({ description: event.currentTarget.value })
              }}
            />
          </label>
          {invalid ? (
            <p role="alert">제목을 써야 넘어갈 수 있어요.</p>
          ) : flow.frames.length < 2 ? null : (
            <p>대표 장면은 사진을 눌러 바꿀 수 있어요.</p>
          )}
        </div>
        <div className={styles.actions}>
          {flow.file === null ? (
            <span />
          ) : (
            <button
              type="button"
              className={styles.textButton}
              onClick={onBack}
            >
              이전
            </button>
          )}
          <button type="submit" className={styles.primaryButton}>
            다음
          </button>
        </div>
      </div>
    </form>
  )
}
