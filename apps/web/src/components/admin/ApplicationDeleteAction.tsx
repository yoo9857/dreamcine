'use client'

import { Button, Dialog } from '@aidream/ui'
import { useRouter } from 'next/navigation'
import React, {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'

type Scope = 'survey' | 'application'

const SCOPES: readonly {
  readonly value: Scope
  readonly label: string
  readonly detail: string
}[] = [
  {
    value: 'survey',
    label: '설문 답변만',
    detail: '지원서와 심사 상태는 그대로 둡니다.',
  },
  {
    value: 'application',
    label: '지원서 전체',
    detail: '연락처, 작품 링크, 설문 답변을 모두 지웁니다.',
  },
]

async function requestDelete(id: string, scope: Scope): Promise<void> {
  const url = `/api/admin/creator-applications/${encodeURIComponent(id)}`
  const response = await fetch(scope === 'survey' ? `${url}/survey` : url, {
    method: 'DELETE',
  })
  // 다른 관리자가 먼저 지웠다면 목적은 이미 이뤄졌다. 목록만 새로 읽는다.
  if (response.ok || response.status === 404) return
  const payload = (await response.json().catch(() => null)) as {
    error?: { message?: string }
  } | null
  throw new Error(payload?.error?.message ?? '삭제하지 못했습니다.')
}

export function ApplicationDeleteAction({
  id,
  displayName,
  email,
  hasSurvey,
}: {
  readonly id: string
  readonly displayName: string
  readonly email: string
  readonly hasSurvey: boolean
}): ReactNode {
  const router = useRouter()
  const group = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  const [open, setOpen] = useState(false)
  // 설문이 있으면 범위를 직접 고르기 전에는 삭제할 수 없다.
  const [picked, setPicked] = useState<Scope | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scope = hasSurvey ? picked : 'application'

  // 여는 버튼이 Dialog 밖에 있어 초점이 저절로 돌아오지 않는다.
  useEffect(() => {
    if (!open && wasOpen.current) trigger.current?.focus()
    wasOpen.current = open
  }, [open])

  function changeOpen(next: boolean): void {
    if (busy) return
    setOpen(next)
    setPicked(null)
    setError(null)
  }

  async function confirm(): Promise<void> {
    if (scope === null) return
    setBusy(true)
    setError(null)
    try {
      await requestDelete(id, scope)
      setOpen(false)
      setPicked(null)
      router.refresh()
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : '삭제하지 못했습니다.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="admin-application-delete"
        aria-label={`${displayName} 지원 정보 삭제`}
        onClick={() => {
          changeOpen(true)
        }}
      >
        삭제
      </button>
      <Dialog
        open={open}
        onOpenChange={changeOpen}
        title="지원 정보 삭제"
        description={`${displayName} · ${email}`}
        className="admin-delete-dialog"
        overlayClassName="admin-delete-overlay"
        footer={
          <>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                changeOpen(false)
              }}
            >
              취소
            </Button>
            <Button
              variant="danger"
              disabled={scope === null || busy}
              onClick={() => {
                void confirm()
              }}
            >
              {busy ? '삭제 중…' : '삭제'}
            </Button>
          </>
        }
      >
        {hasSurvey ? (
          <fieldset className="admin-delete-scopes" disabled={busy}>
            <legend className="sr-only">삭제할 범위</legend>
            {SCOPES.map((option) => (
              <label key={option.value}>
                <input
                  type="radio"
                  name={group}
                  value={option.value}
                  checked={picked === option.value}
                  onChange={() => {
                    setPicked(option.value)
                  }}
                />
                <span>
                  <strong>{option.label}</strong>
                  <small>{option.detail}</small>
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="admin-delete-text">
            연락처와 작품 링크를 포함한 지원서 전체를 지웁니다.
          </p>
        )}
        <p className="admin-delete-text">지운 내용은 되돌릴 수 없습니다.</p>
        {error === null ? null : (
          <p className="admin-delete-error" role="alert">
            {error}
          </p>
        )}
      </Dialog>
    </>
  )
}
