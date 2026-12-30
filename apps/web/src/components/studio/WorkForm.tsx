'use client'

import {
  UpdateEpisodeSchema,
  type EpisodeResponse,
  type SeriesResponse,
} from '@aidream/core'
import { Button, Input, Textarea } from '@aidream/ui'
import { useRouter } from 'next/navigation'
import React, { useState, type ReactNode, type SyntheticEvent } from 'react'

import { readApiError } from '@/src/lib/error-messages'
import type { StudioAssetOption } from '@/src/services/studio/get-studio-dashboard'

import { ReplaceVideoField } from './ReplaceVideoField'
import { ToolsField } from './ToolsField'
import { WORK_TYPE_OPTIONS } from './work-types'
import styles from './works.module.css'

async function patch(path: string, body: unknown): Promise<string | null> {
  const response = await fetch(path, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null)
  if (response?.ok === true) return null
  const payload: unknown = await response?.json().catch(() => null)
  return (
    readApiError(payload)?.message ??
    '저장하지 못했어요. 쓴 내용을 확인해 주세요.'
  )
}

/**
 * 작품 정보. `only` 가 있으면 한 편짜리다.
 *
 * 한 편짜리는 작품과 영상이 제목 · 내용 · 등급을 따로 갖고 있다. 사용자에게는
 * 하나이므로 한 번만 묻고 두 곳에 같이 저장한다.
 */
export function WorkForm({
  series,
  only,
  availableAssets = [],
}: {
  readonly series: SeriesResponse
  readonly only?: EpisodeResponse | undefined
  readonly availableAssets?: readonly StudioAssetOption[]
}): ReactNode {
  const router = useRouter()
  const [aiDisclosure, setAiDisclosure] = useState(only?.aiDisclosure ?? '')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string>()

  async function submit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (only !== undefined && aiDisclosure.trim() === '') {
      setError('사용한 AI 도구를 골라주세요.')
      return
    }
    const data = new FormData(event.currentTarget)
    const text = (name: string): string => {
      const value = data.get(name)
      return typeof value === 'string' ? value : ''
    }
    setBusy(true)
    setSaved(false)
    setError(undefined)
    const about = text('synopsis')
    let problem = await patch(`/api/series/${series.id}`, {
      title: text('title'),
      workType: text('workType'),
      synopsis: about,
      ageRating: text('ageRating'),
      commentsOff: data.get('comments') !== 'on',
      ...(only === undefined
        ? { isCompleted: data.get('isCompleted') === 'on' }
        : {}),
    })
    if (problem === null && only !== undefined) {
      problem = await patch(
        `/api/episodes/${only.id}`,
        UpdateEpisodeSchema.parse({
          title: text('title'),
          description: about.trim() === '' ? null : about,
          ageRating: text('ageRating'),
          aiDisclosure,
          ...(text('assetId') === '' ? {} : { assetId: text('assetId') }),
        }),
      )
    }
    setBusy(false)
    if (problem !== null) {
      setError(problem)
      return
    }
    setSaved(true)
    router.refresh()
  }

  async function remove(): Promise<void> {
    if (
      !window.confirm(
        only === undefined
          ? `“${series.title}” 을 삭제할까요? 모든 회차가 함께 사라져요.`
          : `“${series.title}” 을 삭제할까요?`,
      )
    )
      return
    setBusy(true)
    setError(undefined)
    const response = await fetch(`/api/series/${series.id}`, {
      method: 'DELETE',
    }).catch(() => null)
    if (response?.ok !== true) {
      setBusy(false)
      setError('삭제하지 못했어요. 잠시 후 다시 해주세요.')
      return
    }
    router.push('/studio')
    router.refresh()
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => void submit(event)}
      onChange={() => {
        setSaved(false)
      }}
    >
      <Input
        label="제목"
        name="title"
        defaultValue={series.title}
        required
        maxLength={120}
      />
      <Textarea
        label="내용"
        name="synopsis"
        rows={4}
        defaultValue={series.synopsis ?? only?.description ?? ''}
        maxLength={2000}
      />
      {only === undefined ? null : (
        <ToolsField value={aiDisclosure} onChange={setAiDisclosure} />
      )}
      <div className={styles.fields}>
        <label>
          <span>형식</span>
          <select name="workType" defaultValue={series.workType}>
            {WORK_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>관람 등급</span>
          <select name="ageRating" defaultValue={series.ageRating}>
            <option value="ALL">전체 관람가</option>
            <option value="A12">12세 이상</option>
            <option value="A15">15세 이상</option>
            <option value="A19">19세 이상</option>
          </select>
        </label>
      </div>
      {only === undefined ? null : (
        <ReplaceVideoField
          episodeId={only.id}
          assetId={only.assetId}
          availableAssets={availableAssets}
        />
      )}
      <div className={styles.checks}>
        <label>
          <input
            type="checkbox"
            name="comments"
            defaultChecked={!series.commentsOff}
          />
          댓글 받기
        </label>
        {only === undefined ? (
          <label>
            <input
              type="checkbox"
              name="isCompleted"
              defaultChecked={series.isCompleted}
            />
            완결된 작품
          </label>
        ) : null}
      </div>
      <div className={styles.formEnd}>
        <button
          type="button"
          className={styles.remove}
          disabled={busy}
          onClick={() => void remove()}
        >
          삭제하기
        </button>
        {error === undefined ? (
          <p role="status">{saved ? '저장했어요' : ''}</p>
        ) : (
          <p role="alert">{error}</p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? '저장하는 중' : '저장하기'}
        </Button>
      </div>
    </form>
  )
}
