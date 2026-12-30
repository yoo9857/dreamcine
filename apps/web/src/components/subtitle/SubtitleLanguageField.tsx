'use client'

import {
  SUBTITLE_SOURCE_LANGUAGES,
  subtitleLanguageLabel,
  type SubtitleSourceLanguage,
} from '@aidream/core'
import React, { useId, type ReactNode } from 'react'

/** 자막이 필요 없는 영상. 한국어 작품이 대부분이라 이것이 처음 값이다. */
export type SubtitleChoice = SubtitleSourceLanguage | null

export function SubtitleLanguageField({
  value,
  onChange,
  allowNone = false,
  disabled = false,
}: {
  readonly value: SubtitleChoice
  readonly onChange: (value: SubtitleChoice) => void
  readonly allowNone?: boolean
  readonly disabled?: boolean
}): ReactNode {
  const name = useId()
  const options: readonly { value: SubtitleChoice; label: string }[] = [
    ...(allowNone ? [{ value: null, label: '한국어 · 자막 없음' }] : []),
    ...SUBTITLE_SOURCE_LANGUAGES.map((language) => ({
      value: language,
      label:
        language === 'auto'
          ? '그 외 · 자동 감지'
          : subtitleLanguageLabel(language),
    })),
  ]
  return (
    <fieldset className="studio-subtitle-languages" disabled={disabled}>
      <legend>영상에서 어떤 언어로 말하나요?</legend>
      <div>
        {options.map((option) => (
          <label key={option.value ?? 'none'}>
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => {
                onChange(option.value)
              }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
