import type { WorkType } from '@aidream/core'
import React, { type ReactNode, type RefObject } from 'react'

import type { DetailsDraft, SeriesOption } from './types'
import styles from './upload-flow.module.css'
import type { ReleaseFlow } from './use-release-flow'

const SINGLE_TYPES: readonly {
  readonly value: Exclude<WorkType, 'SERIES'>
  readonly label: string
}[] = [
  { value: 'FILM', label: '영화' },
  { value: 'SHORT_FORM', label: '숏폼' },
  { value: 'MUSIC_VIDEO', label: '뮤직비디오' },
  { value: 'COMMERCIAL', label: '광고' },
  { value: 'OTHER', label: '기타' },
]

/** 버튼으로 늘어놓을 시리즈 수. 이보다 많으면 목록에서 고른다. */
const SERIES_CHIPS = 4
const CELLS = 6

export function seriesOf(
  draft: DetailsDraft,
  works: readonly SeriesOption[],
): SeriesOption | undefined {
  return draft.place === 'SERIES'
    ? works.find((work) => work.id === draft.seriesId)
    : undefined
}

function nextNumber(series: SeriesOption | undefined): number {
  return (series?.recent.at(-1)?.number ?? 0) + 1
}

/** 시리즈로 올리면 남들에게 이렇게 이어져 보인다. */
export function EpisodeStrip({
  flow,
  works,
}: {
  readonly flow: ReleaseFlow
  readonly works: readonly SeriesOption[]
}): ReactNode {
  const series = seriesOf(flow.draft, works)
  const before = series?.recent ?? []
  const current = nextNumber(series)
  const after = Array.from(
    { length: CELLS - before.length - 1 },
    (_, index) => current + index + 1,
  )
  return (
    <ol
      className={styles.episodes}
      data-portrait={flow.portrait}
      aria-label="이어지는 회차"
    >
      {before.map((episode) => (
        <li key={episode.number}>
          {episode.thumbUrl === null ? null : (
            <img src={episode.thumbUrl} alt="" />
          )}
          <span>{episode.number}화</span>
        </li>
      ))}
      <li aria-current="true">
        {flow.frames[flow.cover] === undefined ? null : (
          <img src={flow.frames[flow.cover]} alt="" />
        )}
        <span>{current}화</span>
      </li>
      {after.map((number) => (
        <li key={number} data-empty="true" aria-hidden="true">
          <span>{number}화</span>
        </li>
      ))}
    </ol>
  )
}

/** 이 영상이 한 편으로 끝나는지, 다음 화로 이어지는지 고른다. */
export function WorkPlace({
  flow,
  works,
  invalid,
  nameRef,
}: {
  readonly flow: ReleaseFlow
  readonly works: readonly SeriesOption[]
  readonly invalid: boolean
  readonly nameRef: RefObject<HTMLInputElement | null>
}): ReactNode {
  const { draft, setDraft } = flow
  const serial = draft.place !== 'SINGLE'
  const series = seriesOf(draft, works)
  const type = draft.workType ?? (flow.portrait ? 'SHORT_FORM' : 'FILM')
  const listed = works.length <= SERIES_CHIPS
  const number = nextNumber(series)
  return (
    <div className={styles.place}>
      <div
        className={styles.either}
        role="group"
        aria-label="단편인지 시리즈인지"
      >
        <button
          type="button"
          aria-pressed={!serial}
          onClick={() => {
            setDraft({ place: 'SINGLE' })
          }}
        >
          단편
        </button>
        <button
          type="button"
          aria-pressed={serial}
          onClick={() => {
            if (serial) return
            setDraft(
              works[0] === undefined
                ? { place: 'NEW_SERIES' }
                : {
                    place: 'SERIES',
                    seriesId: draft.seriesId || works[0].id,
                  },
            )
          }}
        >
          시리즈
        </button>
      </div>
      {!serial ? (
        <div className={styles.chips} role="group" aria-label="형식">
          {SINGLE_TYPES.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={option.value === type}
              onClick={() => {
                setDraft({ workType: option.value })
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : (
        <>
          {works.length === 0 ? null : (
            <div className={styles.chips} role="group" aria-label="내 시리즈">
              {listed ? (
                works.map((work) => (
                  <button
                    key={work.id}
                    type="button"
                    aria-pressed={work.id === series?.id}
                    onClick={() => {
                      setDraft({ place: 'SERIES', seriesId: work.id })
                    }}
                  >
                    {work.title}
                  </button>
                ))
              ) : (
                <select
                  aria-label="내 시리즈"
                  value={series?.id ?? ''}
                  onChange={(event) => {
                    setDraft({
                      place: 'SERIES',
                      seriesId: event.currentTarget.value,
                    })
                  }}
                >
                  {series === undefined ? (
                    <option value="">내 시리즈</option>
                  ) : null}
                  {works.map((work) => (
                    <option key={work.id} value={work.id}>
                      {work.title}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                aria-pressed={draft.place === 'NEW_SERIES'}
                onClick={() => {
                  setDraft({ place: 'NEW_SERIES' })
                }}
              >
                새 시리즈
              </button>
            </div>
          )}
          {draft.place === 'NEW_SERIES' ? (
            <label className={styles.line} data-invalid={invalid}>
              <span className={styles.srOnly}>새 시리즈 이름</span>
              <input
                ref={nameRef}
                value={draft.seriesTitle}
                maxLength={120}
                placeholder="시리즈 이름"
                autoComplete="off"
                aria-invalid={invalid}
                onChange={(event) => {
                  setDraft({ seriesTitle: event.currentTarget.value })
                }}
              />
            </label>
          ) : null}
        </>
      )}
      {invalid ? (
        <p role="alert">
          {draft.place === 'SERIES'
            ? '시리즈를 골라주세요.'
            : '시리즈 이름을 써주세요.'}
        </p>
      ) : serial ? (
        <p>
          {number === 1
            ? '1화예요. 한 화가 끝나면 다음 화로 이어져요.'
            : `${series !== undefined && series.season > 1 ? `시즌 ${String(series.season)} ` : ''}${String(number)}화예요. ${String(number - 1)}화를 본 사람에게 이어져요.`}
        </p>
      ) : null}
    </div>
  )
}
