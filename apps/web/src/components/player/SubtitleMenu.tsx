import { subtitleLanguageNative } from '@aidream/core'
import { Captions, CaptionsOff, Type } from 'lucide-react'
import React, { type ReactNode } from 'react'

import {
  SUBTITLE_SIZES,
  type SubtitleController,
  type SubtitleSize,
} from '@/src/hooks/use-subtitles'

const SIZE_LABELS: Readonly<Record<SubtitleSize, string>> = {
  small: '작게',
  medium: '보통',
  large: '크게',
}

const OFF = 'off'

export function SubtitleToggle({
  subtitles,
}: {
  readonly subtitles: SubtitleController
}): ReactNode {
  if (subtitles.tracks.length === 0) return null
  const on = subtitles.language !== null
  return (
    <button
      className="ilog-player-icon-button ilog-player-subtitle-toggle"
      type="button"
      aria-label="자막"
      aria-pressed={on}
      title={on ? '자막 끄기 (C)' : '자막 켜기 (C)'}
      onClick={() => {
        subtitles.toggle()
      }}
    >
      {on ? <Captions /> : <CaptionsOff />}
    </button>
  )
}

export function SubtitleSettings({
  subtitles,
}: {
  readonly subtitles: SubtitleController
}): ReactNode {
  if (subtitles.tracks.length === 0) return null
  return (
    <>
      <label>
        <span>
          <Captions /> 자막
        </span>
        <select
          aria-label="자막 언어"
          value={subtitles.language ?? OFF}
          onChange={(event) => {
            const next = event.target.value
            subtitles.select(next === OFF ? null : next)
          }}
        >
          <option value={OFF}>끔</option>
          {subtitles.tracks.map((track) => (
            <option
              key={track.language}
              value={track.language}
              lang={track.language}
            >
              {subtitleLanguageNative(track.language)}
            </option>
          ))}
        </select>
      </label>
      {subtitles.language === null ? null : (
        <label>
          <span>
            <Type /> 자막 크기
          </span>
          <select
            aria-label="자막 크기"
            value={subtitles.size}
            onChange={(event) => {
              subtitles.setSize(event.target.value as SubtitleSize)
            }}
          >
            {SUBTITLE_SIZES.map((size) => (
              <option key={size} value={size}>
                {SIZE_LABELS[size]}
              </option>
            ))}
          </select>
        </label>
      )}
      {subtitles.failed ? (
        <p className="ilog-player-settings-note" role="status">
          자막을 불러오지 못했습니다.
        </p>
      ) : null}
    </>
  )
}
