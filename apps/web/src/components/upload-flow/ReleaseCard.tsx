import {
  AgeRating,
  LIMITS,
  normalizeTag,
  SUBTITLE_SOURCE_LANGUAGES,
  subtitleLanguageLabel,
} from '@aidream/core'
import Link from 'next/link'
import React, { useRef, useState, type ReactNode } from 'react'

import { TAG_OPTIONS } from '@/src/lib/tag-options'

import { ChipPicker } from './ChipPicker'
import { CoverImage } from './CoverImage'
import { DoneStage } from './DoneStage'
import type { DetailsDraft, SeriesOption, Visibility } from './types'
import styles from './upload-flow.module.css'
import type { ReleaseFlow } from './use-release-flow'
import { EpisodeStrip, seriesOf, WorkPlace } from './WorkPlace'

const AGE_LABEL: Readonly<Record<AgeRating, string>> = {
  ALL: '전체',
  A12: '12세',
  A15: '15세',
  A19: '19세',
}

const LANGUAGES = ['ko', ...SUBTITLE_SOURCE_LANGUAGES] as const

function languageLabel(language: DetailsDraft['language']): string {
  return language === 'auto' ? '그 외' : subtitleLanguageLabel(language)
}

type Row = 'language' | 'age' | 'tags'

/** 낮은 화면에서는 연 줄이 버튼 아래에 가려진다. 열릴 때 한 번 끌어올린다. */
function reveal(node: HTMLElement | null): void {
  node?.scrollIntoView({ block: 'nearest' })
}

/** 서버가 저장하는 모양. 쓸 수 없는 글자뿐이면 빈 글자다. */
function tagKey(tag: string): string {
  try {
    return normalizeTag(tag)
  } catch {
    return ''
  }
}

/** 기본값이 보이는 한 줄. 누르면 고를 것이 펼쳐지고, 고르면 접힌다. */
function ChoiceRow<T extends string>({
  label,
  shown,
  open,
  options,
  labelOf,
  value,
  note,
  onToggle,
  onChange,
}: {
  readonly label: string
  readonly shown: string
  readonly open: boolean
  readonly options: readonly T[]
  readonly labelOf: (value: T) => string
  readonly value: T
  readonly note?: string
  readonly onToggle: () => void
  readonly onChange: (value: T) => void
}): ReactNode {
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <span>{label}</span>
        <strong>{shown}</strong>
      </button>
      {open ? (
        <div ref={reveal}>
          <div className={styles.choices}>
            {options.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === value}
                onClick={() => {
                  onChange(option)
                }}
              >
                {labelOf(option)}
              </button>
            ))}
          </div>
          {note === undefined ? null : <p>{note}</p>}
        </div>
      ) : null}
    </li>
  )
}

/**
 * 4. 마지막 확인. 왼쪽은 남들에게 보일 모습 그대로이고, 오른쪽은 묻지 않고
 * 채워 둔 기본값이다. 어느 쪽이든 고칠 것만 누른다.
 */
export function ReleaseCard({
  flow,
  works,
  finished,
  onEditTitle,
  onEditTools,
}: {
  readonly flow: ReleaseFlow
  readonly works: readonly SeriesOption[]
  readonly finished: boolean
  readonly onEditTitle: () => void
  readonly onEditTools: () => void
}): ReactNode {
  const { draft, setDraft } = flow
  const [open, setOpen] = useState<Row>()
  const [asked, setAsked] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const unnamed =
    (draft.place === 'NEW_SERIES' && draft.seriesTitle.trim() === '') ||
    (draft.place === 'SERIES' && seriesOf(draft, works) === undefined)
  const decide = (visibility: Visibility): void => {
    if (unnamed) {
      setAsked(true)
      nameRef.current?.focus()
      return
    }
    flow.decide(visibility)
  }
  const toggle = (row: Row): void => {
    setOpen(open === row ? undefined : row)
  }

  return (
    <div className={styles.split} data-short="true">
      <div className={styles.media}>
        <CoverImage flow={flow} />
        {draft.place === 'SINGLE' ? null : (
          <EpisodeStrip flow={flow} works={works} />
        )}
        <div className={styles.caption}>
          <button type="button" disabled={finished} onClick={onEditTitle}>
            <span className={styles.srOnly}>제목 고치기: </span>
            <strong>{draft.title.trim()}</strong>
          </button>
          <button type="button" disabled={finished} onClick={onEditTools}>
            <span className={styles.srOnly}>AI 도구 고치기: </span>
            {draft.tools.join(', ')}
          </button>
        </div>
      </div>
      {finished ? (
        <DoneStage
          state={flow.upload.state}
          visibility={flow.decision ?? 'PUBLIC'}
          released={flow.released}
          serial={draft.place !== 'SINGLE'}
          error={flow.releaseError}
          failure={flow.failure}
          onEdit={() => {
            flow.decide(undefined)
          }}
          onAgain={() => {
            flow.decide(flow.decision)
          }}
          onRestart={flow.restart}
        />
      ) : (
        <div className={styles.ask}>
          <div>
            <h2 tabIndex={-1}>이대로 공개할까요</h2>
            <WorkPlace
              flow={flow}
              works={works}
              invalid={asked && unnamed}
              nameRef={nameRef}
            />
            <ul className={styles.rows}>
              <ChoiceRow
                label="영상 언어"
                shown={
                  draft.language === 'ko'
                    ? languageLabel('ko')
                    : `${languageLabel(draft.language)} · 한국어 자막 만들기`
                }
                note="외국어를 고르면 한국어 자막을 만들고, 완성되면 알려드려요."
                open={open === 'language'}
                options={LANGUAGES}
                labelOf={languageLabel}
                value={draft.language}
                onToggle={() => {
                  toggle('language')
                }}
                onChange={(language) => {
                  setDraft({ language })
                  setOpen(undefined)
                }}
              />
              <ChoiceRow
                label="관람 등급"
                shown={AGE_LABEL[draft.ageRating]}
                open={open === 'age'}
                options={AgeRating}
                labelOf={(value) => AGE_LABEL[value]}
                value={draft.ageRating}
                onToggle={() => {
                  toggle('age')
                }}
                onChange={(ageRating) => {
                  setDraft({ ageRating })
                  setOpen(undefined)
                }}
              />
              <li>
                <button
                  type="button"
                  aria-expanded={open === 'tags'}
                  onClick={() => {
                    toggle('tags')
                  }}
                >
                  <span>태그</span>
                  <strong>
                    {draft.tags.length === 0
                      ? '없음'
                      : draft.tags.map((tag) => `#${tag}`).join(' ')}
                  </strong>
                </button>
                {open === 'tags' ? (
                  <div ref={reveal}>
                    <ChipPicker
                      label="태그"
                      groups={[{ options: TAG_OPTIONS }]}
                      value={draft.tags}
                      max={LIMITS.TAGS_PER_EPISODE}
                      placeholder="다른 태그"
                      keyOf={tagKey}
                      clean={(text) => {
                        const tag = text
                          .replace(/#/gu, '')
                          .trim()
                          .slice(0, 24)
                          .trim()
                        return tagKey(tag) === '' ? '' : tag
                      }}
                      onChange={(tags) => {
                        setDraft({ tags })
                      }}
                    />
                  </div>
                ) : null}
              </li>
            </ul>
            <p>
              내가 권리를 가진 영상만 올릴 수 있어요.{' '}
              <Link href="/terms" target="_blank">
                약관
              </Link>
            </p>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => {
                decide('PRIVATE')
              }}
            >
              비공개로 저장
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => {
                decide('PUBLIC')
              }}
            >
              공개하기
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
