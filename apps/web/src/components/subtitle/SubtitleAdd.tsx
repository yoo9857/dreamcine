'use client'

import {
  SUBTITLE_LANGUAGES,
  subtitleLanguageLabel,
  type StudioSubtitleTrack,
} from '@aidream/core'
import { Button } from '@aidream/ui'
import { ChevronRight } from 'lucide-react'
import React, { useId, useState, type ReactNode } from 'react'

import type { AddMethod } from './subtitle-place'
import { SpokenLanguage } from './SubtitleHome'

/** 자막을 넣는 세 가지 길. 아직 자막이 없으면 이것이 첫 화면이다. */
export function SubtitleAdd({
  first,
  canAsk,
  spokenLanguage,
  busy,
  error,
  onSpoken,
  onPick,
}: {
  /** 이 영상의 첫 자막인가. */
  readonly first: boolean
  /** AI 에게 한국어 자막을 맡길 수 있는가. */
  readonly canAsk: boolean
  readonly spokenLanguage: string
  readonly busy: boolean
  readonly error: string | null
  readonly onSpoken: (language: string) => void
  readonly onPick: (method: AddMethod) => void
}): ReactNode {
  const ways: readonly {
    readonly method: AddMethod
    readonly label: string
    readonly detail: string
  }[] = [
    {
      method: 'files',
      label: '파일 올리기',
      detail: 'SRT, VTT. 여러 언어를 한 번에 올릴 수 있습니다.',
    },
    {
      method: 'write',
      label: '직접 쓰기',
      detail: first
        ? '영상을 보며 문장을 하나씩 씁니다.'
        : '지금 있는 자막을 보며 다른 언어로 옮겨 씁니다.',
    },
    ...(canAsk
      ? [
          {
            method: 'ai' as const,
            label: 'AI로 한국어 자막 만들기',
            detail: '외국어 영상의 대사를 듣고 한국어로 옮깁니다.',
          },
        ]
      : []),
  ]
  return (
    <section className="studio-subtitle-ask">
      <h2>자막을 어떻게 넣을까요?</h2>
      <ul className="studio-subtitle-tracks">
        {ways.map((way) => (
          <li key={way.method}>
            <button
              type="button"
              onClick={() => {
                onPick(way.method)
              }}
            >
              <span>{way.label}</span>
              <small>{way.detail}</small>
            </button>
            <ChevronRight aria-hidden="true" />
          </li>
        ))}
      </ul>
      {/* 목록이 생기면 거기에 있다. 처음에는 고를 곳이 여기뿐이다. */}
      {first ? (
        <SpokenLanguage
          value={spokenLanguage}
          busy={busy}
          onChange={onSpoken}
        />
      ) : null}
      {error === null ? null : (
        <footer>
          <p role="alert">{error}</p>
        </footer>
      )}
    </section>
  )
}

const NO_TIMING = 'none'

/** 쓸 언어를 고른다. 다른 자막이 있으면 그 시각을 빌려 글만 쓰면 된다. */
export function SubtitleWrite({
  tracks,
  taken,
  spokenLanguage,
  busy,
  error,
  onStart,
}: {
  readonly tracks: readonly StudioSubtitleTrack[]
  readonly taken: readonly string[]
  readonly spokenLanguage: string
  readonly busy: boolean
  readonly error: string | null
  readonly onStart: (language: string, timingFrom: string | null) => void
}): ReactNode {
  const id = useId()
  const timed = tracks.filter((track) => track.sentences > 0)
  const [language, setLanguage] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [timing, setTiming] = useState(
    () =>
      (timed.find((track) => track.language === spokenLanguage) ?? timed[0])
        ?.language ?? NO_TIMING,
  )
  const wanted = search.trim().toLowerCase()
  const found = SUBTITLE_LANGUAGES.filter(
    (option) =>
      !taken.includes(option.code) &&
      [option.code, option.label, option.native].some((name) =>
        name.toLowerCase().includes(wanted),
      ),
  )
  return (
    <section className="studio-subtitle-ask">
      <h2>어떤 언어로 쓸까요?</h2>
      <input
        className="studio-subtitle-search"
        type="search"
        aria-label="언어 찾기"
        placeholder="언어 찾기"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value)
        }}
      />
      <fieldset className="studio-subtitle-languages" disabled={busy}>
        <legend>자막 언어</legend>
        <div>
          {found.map((option) => (
            <label key={option.code}>
              <input
                type="radio"
                name={id}
                checked={language === option.code}
                onChange={() => {
                  setLanguage(option.code)
                }}
              />
              <span>
                {option.label}
                <small lang={option.code}>{option.native}</small>
              </span>
            </label>
          ))}
        </div>
        {found.length === 0 ? <p>찾는 언어가 없습니다.</p> : null}
      </fieldset>
      <footer>
        {error === null ? null : <p role="alert">{error}</p>}
        {timed.length === 0 ? null : (
          <label className="studio-subtitle-spoken">
            <span>문장 시각</span>
            <select
              value={timing}
              onChange={(event) => {
                setTiming(event.target.value)
              }}
            >
              {timed.map((track) => (
                <option key={track.language} value={track.language}>
                  {subtitleLanguageLabel(track.language)} 자막과 같게
                </option>
              ))}
              <option value={NO_TIMING}>처음부터 직접</option>
            </select>
          </label>
        )}
        <Button
          type="button"
          size="lg"
          loading={busy}
          disabled={language === null}
          onClick={() => {
            if (language !== null)
              onStart(language, timing === NO_TIMING ? null : timing)
          }}
        >
          {language === null
            ? '쓰기 시작'
            : `${subtitleLanguageLabel(language)} 쓰기 시작`}
        </Button>
      </footer>
    </section>
  )
}
