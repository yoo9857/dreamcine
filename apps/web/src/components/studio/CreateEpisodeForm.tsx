'use client'

import {
  SUBTITLE_SOURCE_LANGUAGES,
  EpisodeResponseSchema,
  type EpisodeResponse,
  type WorkType,
} from '@aidream/core'
import { Button, Input, Textarea } from '@aidream/ui'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, {
  useMemo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from 'react'

import {
  SubtitleLanguageField,
  type SubtitleChoice,
} from '@/src/components/subtitle/SubtitleLanguageField'
import type { StudioAssetOption } from '@/src/services/studio/get-studio-dashboard'

import { AiDisclosureField } from './AiDisclosureField'
import { readApiError } from '@/src/lib/error-messages'

export interface EpisodeDraftSummary {
  readonly title: string
  readonly assetId: string
  readonly aiDisclosure: string
  readonly ageRating: string
}

function discardLocalDraft(seriesId: string): void {
  try {
    window.sessionStorage.removeItem(`ilog:episode-draft:${seriesId}`)
  } catch {
    // Server saving succeeds even when browser storage is unavailable.
    return
  }
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return '길이 확인 중'
  const minutes = Math.floor(seconds / 60)
  const remainder = String(seconds % 60).padStart(2, '0')
  return `${String(minutes)}:${remainder}`
}

function previewFrameStyles(
  asset: StudioAssetOption,
): readonly CSSProperties[] {
  if (asset.durationSec === null) return []
  const count = Math.max(1, Math.ceil(asset.durationSec / 10))
  const columns = Math.min(10, count)
  const rows = Math.ceil(count / columns)
  const samples = Math.min(5, count)
  return Array.from({ length: samples }, (_, sample) => {
    const index = Math.min(count - 1, Math.floor((sample * count) / samples))
    const column = index % columns
    const row = Math.floor(index / columns)
    return {
      backgroundImage: `url("${asset.spriteUrl}")`,
      backgroundSize: `${String(columns * 100)}% ${String(rows * 100)}%`,
      backgroundPosition: `${columns === 1 ? '0' : String((column / (columns - 1)) * 100)}% ${rows === 1 ? '0' : String((row / (rows - 1)) * 100)}%`,
    }
  })
}

export function CreateEpisodeForm({
  availableAssets = [],
  onCreated,
  preferredAssetId,
  seriesId,
  workType = 'SERIES',
  formId,
  mediaTools,
  hideFooter = false,
  onDraftChange,
  onBusyChange,
  activeSection,
}: {
  readonly availableAssets?: readonly StudioAssetOption[]
  readonly onCreated?: (episode: EpisodeResponse) => void
  readonly preferredAssetId?: string
  readonly seriesId: string
  readonly workType?: WorkType
  readonly formId?: string
  readonly mediaTools?: ReactNode
  readonly hideFooter?: boolean
  readonly onDraftChange?: (draft: EpisodeDraftSummary) => void
  readonly onBusyChange?: (busy: boolean) => void
  readonly activeSection?: 'media' | 'details'
}): ReactNode {
  const router = useRouter()
  const [aiDisclosure, setAiDisclosure] = useState('')
  const [subtitleChoice, setSubtitleChoice] = useState<SubtitleChoice>(null)
  // 임시 저장은 화면이 다시 그려지기 전에 일어난다. 고른 값을 바로 읽을 자리가 필요하다.
  const subtitleDraft = useRef<SubtitleChoice>(null)
  const chooseSubtitle = (value: SubtitleChoice): void => {
    subtitleDraft.current = value
    setSubtitleChoice(value)
  }
  const [selectedAssetId, setSelectedAssetId] = useState(preferredAssetId ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const appliedPreferredAsset = useRef<string | undefined>(undefined)
  const restoredDraft = useRef(false)
  const errorRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (error !== null) errorRef.current?.focus()
  }, [error])
  const reportDraft = useCallback(
    (assetId?: string, disclosure?: string): void => {
      if (formRef.current === null || submitting.current) return
      const values = new FormData(formRef.current)
      const read = (name: string, fallback = ''): string => {
        const value = values.get(name)
        return typeof value === 'string' ? value : fallback
      }
      onDraftChange?.({
        title: read('title'),
        assetId: assetId ?? read('assetId'),
        aiDisclosure: disclosure ?? read('aiDisclosure'),
        ageRating: read('ageRating', 'ALL'),
      })
      if (seriesId !== '') {
        try {
          window.sessionStorage.setItem(
            `ilog:episode-draft:${seriesId}`,
            JSON.stringify({
              title: read('title'),
              description: read('description'),
              tags: read('tags'),
              seasonNumber: read('seasonNumber', '1'),
              number: read('number', '1'),
              ageRating: read('ageRating', 'ALL'),
              assetId: assetId ?? read('assetId'),
              aiDisclosure: disclosure ?? read('aiDisclosure'),
              subtitle: subtitleDraft.current,
            }),
          )
        } catch {
          /* Writing remains available when browser storage is disabled. */
          return
        }
      }
    },
    [onDraftChange, seriesId],
  )
  useEffect(() => {
    if (seriesId === '' || restoredDraft.current || formRef.current === null)
      return
    restoredDraft.current = true
    const form = formRef.current
    // Switching series within the flow keeps the current inputs.
    if (new FormData(form).get('title') !== '') return
    try {
      const raw = window.sessionStorage.getItem(
        `ilog:episode-draft:${seriesId}`,
      )
      if (raw === null) return
      const saved: unknown = JSON.parse(raw)
      if (typeof saved !== 'object' || saved === null) return
      for (const name of [
        'title',
        'description',
        'tags',
        'seasonNumber',
        'number',
        'ageRating',
      ]) {
        const element = form.elements.namedItem(name)
        if (
          (element instanceof HTMLInputElement ||
            element instanceof HTMLTextAreaElement ||
            element instanceof HTMLSelectElement) &&
          name in saved
        ) {
          const value: unknown = Reflect.get(saved, name)
          if (typeof value === 'string') element.value = value
        }
      }
      const disclosure =
        'aiDisclosure' in saved && typeof saved.aiDisclosure === 'string'
          ? saved.aiDisclosure
          : ''
      const assetId =
        'assetId' in saved &&
        typeof saved.assetId === 'string' &&
        availableAssets.some((asset) => asset.id === saved.assetId)
          ? saved.assetId
          : ''
      const savedSubtitle: unknown = Reflect.get(saved, 'subtitle')
      const subtitle =
        SUBTITLE_SOURCE_LANGUAGES.find(
          (language) => language === savedSubtitle,
        ) ?? null
      subtitleDraft.current = subtitle
      setSubtitleChoice(subtitle)
      setAiDisclosure(disclosure)
      setSelectedAssetId(assetId)
      reportDraft(assetId, disclosure)
    } catch {
      /* A missing or malformed local draft must not block creation. */
      return
    }
  }, [seriesId, availableAssets, reportDraft])
  useEffect(() => {
    if (
      submitting.current ||
      preferredAssetId === undefined ||
      appliedPreferredAsset.current === preferredAssetId ||
      !availableAssets.some((asset) => asset.id === preferredAssetId)
    )
      return
    appliedPreferredAsset.current = preferredAssetId
    setError(null)
    setSelectedAssetId(preferredAssetId)
    reportDraft(preferredAssetId)
  }, [preferredAssetId, availableAssets, reportDraft])
  const episodic = workType === 'SERIES'
  const shortForm = workType === 'SHORT_FORM'
  const selectedAsset = availableAssets.find(
    (asset) => asset.id === selectedAssetId,
  )
  const frames = useMemo(
    () =>
      selectedAsset === undefined ? [] : previewFrameStyles(selectedAsset),
    [selectedAsset],
  )

  const submit = async (
    event: SyntheticEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault()
    if (activeSection === 'media') return
    if (submitting.current) return
    if (seriesId === '') {
      setError('등록할 시리즈를 먼저 선택하거나 만들어 주세요.')
      return
    }
    if (selectedAsset === undefined) {
      setError(
        '영상이 아직 준비되지 않았습니다. 작성 내용은 유지되며, 준비가 끝나면 등록할 수 있습니다.',
      )
      return
    }
    if (aiDisclosure.trim() === '') {
      setError('AI 제작 표기를 입력해 주세요.')
      return
    }
    const form = event.currentTarget
    const data = new FormData(form)
    const description = data.get('description')
    const tagsValue = data.get('tags')
    setBusy(true)
    submitting.current = true
    onBusyChange?.(true)
    setError(null)
    try {
      const response = await fetch('/api/episodes', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          seriesId,
          seasonNumber: Number(data.get('seasonNumber')),
          number: Number(data.get('number')),
          title: data.get('title'),
          ...(typeof description === 'string' && description !== ''
            ? { description }
            : {}),
          assetId: data.get('assetId'),
          ageRating: data.get('ageRating'),
          aiDisclosure,
          ...(subtitleChoice === null
            ? {}
            : { subtitle: { sourceLanguage: subtitleChoice } }),
          tags: (typeof tagsValue === 'string' ? tagsValue : '')
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
        }),
      })
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null)
        setError(
          readApiError(payload)?.message ??
            '콘텐츠를 만들지 못했습니다. 영상 연결과 회차 정보를 확인해 주세요.',
        )
        return
      }
      const episode = EpisodeResponseSchema.parse(await response.json())
      discardLocalDraft(seriesId)
      form.reset()
      setSelectedAssetId('')
      setAiDisclosure('')
      chooseSubtitle(null)
      router.refresh()
      onCreated?.(episode)
      onDraftChange?.({
        title: '',
        assetId: '',
        aiDisclosure: '',
        ageRating: 'ALL',
      })
    } catch {
      setError(
        '등록 결과를 확인하지 못했습니다. 입력 내용은 유지됩니다. 연결을 확인하고 콘텐츠 목록에서 저장 여부를 확인해 주세요.',
      )
    } finally {
      submitting.current = false
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  return (
    <form
      id={formId}
      ref={formRef}
      aria-busy={busy}
      onChangeCapture={() => {
        reportDraft()
      }}
      onSubmit={(event) => void submit(event)}
      className="studio-episode-form"
    >
      <fieldset
        className="studio-episode-form-main"
        disabled={busy}
        hidden={activeSection === 'media'}
      >
        <section className="studio-episode-form-section">
          <header className="studio-episode-form-heading">
            <span>01</span>
            <div>
              <h3>{episodic ? '회차 정보' : '영상 정보'}</h3>
              <p>목록에서 바로 구분할 수 있는 위치와 제목을 정합니다.</p>
            </div>
          </header>
          <div className="studio-episode-identity-grid">
            <div className="studio-episode-position-fields">
              {episodic ? (
                <Input
                  label="시즌"
                  name="seasonNumber"
                  type="number"
                  min={1}
                  defaultValue={1}
                  required
                />
              ) : (
                <input type="hidden" name="seasonNumber" value="1" />
              )}
              <Input
                label={episodic ? '회차' : '영상 순서'}
                name="number"
                type="number"
                min={1}
                defaultValue={1}
                required
              />
            </div>
            <Input
              label={episodic ? '회차 제목' : '영상 제목'}
              name="title"
              required
              maxLength={160}
              placeholder={episodic ? '예: 첫 번째 여정' : '예: 메인 필름'}
            />
          </div>
        </section>

        <section className="studio-episode-form-section">
          <AiDisclosureField
            value={aiDisclosure}
            onChange={(value) => {
              setAiDisclosure(value)
              reportDraft(undefined, value)
            }}
          />
        </section>
        <section className="studio-episode-form-section">
          <SubtitleLanguageField
            value={subtitleChoice}
            onChange={(value) => {
              chooseSubtitle(value)
              reportDraft()
            }}
            allowNone
            disabled={busy}
          />
          <p className="studio-subtitle-hint" role="status">
            {subtitleChoice === null
              ? '일본어·영어 등 외국어 영상이면 언어를 고르세요. ilog가 한국어 자막을 만들어 넣습니다.'
              : '등록하면 바로 한국어 자막 제작을 시작합니다. 완성되면 알림으로 알려드리고, 문장은 직접 고칠 수 있습니다.'}
          </p>
        </section>
        <details className="studio-episode-extra">
          <summary>
            설명·태그·관람 등급 <span>선택 사항</span>
          </summary>
          <Textarea
            label="설명"
            name="description"
            maxLength={2000}
            placeholder="내용을 짧고 명확하게 소개해 주세요."
          />
          <div className="studio-episode-meta-grid">
            <Input
              label="태그"
              name="tags"
              placeholder="예: 판타지, 모험, 독립영화"
              hint="쉼표로 구분하며 최대 10개까지 입력할 수 있습니다."
            />
            <label className="studio-field-label">
              <span>관람 등급</span>
              <select name="ageRating" defaultValue="ALL">
                <option value="ALL">전체 관람가</option>
                <option value="A12">12세 이상</option>
                <option value="A15">15세 이상</option>
                <option value="A19">19세 이상</option>
              </select>
            </label>
          </div>
        </details>
      </fieldset>

      <aside
        className="studio-episode-media-workspace"
        hidden={activeSection === 'details'}
      >
        <header className="studio-episode-form-heading">
          <span>03</span>
          <div>
            <h3>재생 영상</h3>
            <p>{shortForm ? '세로형' : '가로형'} 썸네일 기준으로 확인합니다.</p>
          </div>
        </header>
        {mediaTools}
        {availableAssets.length === 0 ? (
          <div className="studio-asset-picker-empty">
            <strong>연결할 준비 완료 영상이 없습니다</strong>
            <p>업로드와 변환이 끝나면 이곳에서 바로 선택할 수 있습니다.</p>
            <Link href="/studio/upload">미디어 보관함에서 업로드</Link>
          </div>
        ) : (
          <div
            className="studio-asset-choice-list"
            role="radiogroup"
            aria-label="업로드 완료 영상"
          >
            {availableAssets.map((asset) => (
              <label key={asset.id} className="studio-asset-choice">
                <input
                  type="radio"
                  name="assetId"
                  value={asset.id}
                  required
                  disabled={busy}
                  checked={selectedAssetId === asset.id}
                  onChange={() => {
                    setSelectedAssetId(asset.id)
                  }}
                />
                <span
                  className={shortForm ? 'is-vertical' : 'is-horizontal'}
                  aria-hidden="true"
                >
                  <img
                    src={
                      shortForm
                        ? (asset.posterUrl ?? asset.thumbnailUrl)
                        : asset.thumbnailUrl
                    }
                    alt=""
                  />
                </span>
                <span>
                  <strong>{asset.fileName}</strong>
                  <small>{formatDuration(asset.durationSec)} · 변환 완료</small>
                </span>
              </label>
            ))}
          </div>
        )}
        {selectedAsset === undefined ? (
          <p className="studio-asset-choice-hint">
            영상을 선택하면 자동 추출한 장면을 미리 볼 수 있습니다.
          </p>
        ) : (
          <div className="studio-frame-preview">
            <div>
              <strong>장면 미리보기</strong>
              <small>영상 전체에서 일정 간격으로 추출</small>
            </div>
            <div className="studio-frame-strip">
              {frames.map((style, index) => (
                <span key={index} style={style} aria-hidden="true" />
              ))}
            </div>
          </div>
        )}
      </aside>

      {error === null ? null : (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="studio-registration-error"
        >
          {error}
        </p>
      )}
      {hideFooter ? null : (
        <footer className="studio-episode-form-footer">
          <p>
            추가 후 콘텐츠 목록에서 공개 상태와 세부 정보를 수정할 수 있습니다.
          </p>
          <Button
            type="submit"
            disabled={busy || availableAssets.length === 0 || seriesId === ''}
          >
            {busy ? '추가 중…' : episodic ? '회차 추가' : '영상 추가'}
          </Button>
        </footer>
      )}
    </form>
  )
}
