'use client'

import React, { useState, type ReactNode } from 'react'

import type { ReportForm as ReportFormView, ReportTarget } from './ReportForm'

export interface ReportDialogProps extends ReportTarget {
  trigger: ReactNode
}

export function ReportDialog({
  target,
  targetId,
  trigger,
}: ReportDialogProps): ReactNode {
  const [Form, setForm] = useState<typeof ReportFormView | null>(null)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)

  async function show(): Promise<void> {
    setFailed(false)
    try {
      const { ReportForm } = await import('./ReportForm')
      setForm(() => ReportForm)
      setOpen(true)
    } catch {
      // 끊긴 인터넷이나 배포 직후. 아무 반응이 없으면 고장으로 보인다.
      setFailed(true)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void show()
        }}
      >
        {trigger}
      </button>
      {failed ? (
        <span role="alert">
          신고 창을 열지 못했습니다. 새로고침한 뒤 다시 눌러 주세요.
        </span>
      ) : null}
      {Form === null ? null : (
        <Form
          target={target}
          targetId={targetId}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </>
  )
}
