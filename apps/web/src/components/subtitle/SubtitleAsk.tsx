'use client'

import { Button } from '@aidream/ui'
import React, { useEffect, useId, useRef, type ReactNode } from 'react'

export interface Question {
  readonly title: string
  readonly detail: string
  readonly action: string
  readonly run: () => void
}

/** 되돌릴 수 없는 일 앞에서 한 번 묻는다. 브라우저의 확인창 대신 쓴다. */
export function SubtitleAsk({
  question,
  onClose,
}: {
  readonly question: Question
  readonly onClose: () => void
}): ReactNode {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="studio-subtitle-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-detail`}
      onClose={onClose}
      onClick={(event) => {
        // 창 바깥의 어두운 곳을 누르면 닫는다.
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div>
        <h2 id={`${id}-title`}>{question.title}</h2>
        <p id={`${id}-detail`}>{question.detail}</p>
        <footer>
          <Button type="button" variant="ghost" autoFocus onClick={onClose}>
            닫기
          </Button>
          <Button
            type="button"
            onClick={() => {
              onClose()
              question.run()
            }}
          >
            {question.action}
          </Button>
        </footer>
      </div>
    </dialog>
  )
}
