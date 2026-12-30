'use client'

import type { EpisodeResponse, WorkType } from '@aidream/core'
import { Button, Input, Textarea } from '@aidream/ui'
import { useRouter } from 'next/navigation'
import React, { useState, type ReactNode, type SyntheticEvent } from 'react'

import type { StudioAssetOption } from '@/src/services/studio/get-studio-dashboard'

import { EpisodeCoverField } from './EpisodeCoverField'
import { ReplaceVideoField } from './ReplaceVideoField'
import { ToolsField } from './ToolsField'
import styles from './works.module.css'

export function EditEpisodeForm({
  availableAssets,
  episode,
  onClose,
  onSwapping,
  swapping = false,
  seasonNumber = 1,
  workType = 'SERIES',
}: {
  readonly availableAssets: readonly StudioAssetOption[]
  readonly episode: EpisodeResponse
  readonly onClose: () => void
  /** 새 영상을 올리는 동안은 폼을 닫지 않는다. 닫으면 전송이 끊긴다. */
  readonly swapping?: boolean
  readonly onSwapping?: (swapping: boolean) => void
  readonly seasonNumber?: number
  readonly workType?: WorkType
}): ReactNode {
  const router = useRouter()
  const [aiDisclosure, setAiDisclosure] = useState(episode.aiDisclosure ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const episodic = workType === 'SERIES'

  async function submit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (aiDisclosure.trim() === '') {
      setError('사용한 AI 도구를 골라주세요.')
      return
    }
    const data = new FormData(event.currentTarget)
    const description = data.get('description')
    const assetId = data.get('assetId')
    setBusy(true)
    setSaved(false)
    setError('')
    const response = await fetch(`/api/episodes/${episode.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        seasonNumber: Number(data.get('seasonNumber')),
        number: Number(data.get('number')),
        title: data.get('title'),
        description:
          typeof description === 'string' && description !== ''
            ? description
            : null,
        ageRating: data.get('ageRating'),
        aiDisclosure,
        ...(typeof assetId === 'string' && assetId !== '' ? { assetId } : {}),
      }),
    })
    setBusy(false)
    if (!response.ok) {
      setError('저장하지 못했어요. 쓴 내용을 확인해 주세요.')
      return
    }
    if (swapping) setSaved(true)
    else onClose()
    router.refresh()
  }

  async function remove(): Promise<void> {
    if (!window.confirm(`“${episode.title}” 을 삭제할까요?`)) return
    setBusy(true)
    setError('')
    const response = await fetch(`/api/episodes/${episode.id}`, {
      method: 'DELETE',
    }).catch(() => null)
    setBusy(false)
    if (response?.ok !== true) {
      setError('삭제하지 못했어요. 잠시 후 다시 해주세요.')
      return
    }
    onClose()
    router.refresh()
  }

  return (
    <form
      className={styles.form}
      data-wide="true"
      onSubmit={(event) => void submit(event)}
    >
      <Input
        label="제목"
        name="title"
        defaultValue={episode.title}
        required
        maxLength={160}
      />
      <Textarea
        label="내용"
        name="description"
        rows={3}
        defaultValue={episode.description ?? ''}
        maxLength={2000}
      />
      <ToolsField value={aiDisclosure} onChange={setAiDisclosure} />
      <div className={styles.fields}>
        {episodic ? (
          <Input
            label="시즌"
            name="seasonNumber"
            type="number"
            min={1}
            defaultValue={seasonNumber}
            required
          />
        ) : (
          <input type="hidden" name="seasonNumber" value="1" />
        )}
        <Input
          label={episodic ? '회차' : '순서'}
          name="number"
          type="number"
          min={1}
          defaultValue={episode.number}
          required
        />
        <label>
          <span>관람 등급</span>
          <select name="ageRating" defaultValue={episode.ageRating}>
            <option value="ALL">전체 관람가</option>
            <option value="A12">12세 이상</option>
            <option value="A15">15세 이상</option>
            <option value="A19">19세 이상</option>
          </select>
        </label>
      </div>
      {episode.assetId === null ? null : (
        <EpisodeCoverField episodeId={episode.id} workType={workType} />
      )}
      <ReplaceVideoField
        episodeId={episode.id}
        assetId={episode.assetId}
        availableAssets={availableAssets}
        {...(onSwapping === undefined ? {} : { onBusy: onSwapping })}
      />
      <div className={styles.formEnd}>
        <button
          type="button"
          className={styles.remove}
          disabled={busy || swapping}
          onClick={() => void remove()}
        >
          삭제하기
        </button>
        {error === '' ? (
          <p role="status">{saved ? '저장했어요' : ''}</p>
        ) : (
          <p role="alert">{error}</p>
        )}
        <Button
          type="button"
          variant="secondary"
          disabled={busy || swapping}
          onClick={onClose}
        >
          취소
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? '저장하는 중' : '저장하기'}
        </Button>
      </div>
    </form>
  )
}
