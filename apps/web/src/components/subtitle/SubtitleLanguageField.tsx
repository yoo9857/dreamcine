'use client'

import {
  SUBTITLE_SOURCE_LANGUAGES,
  subtitleLanguageLabel,
  type SubtitleSourceLanguage,
} from '@aidream/core'
import React, { useId, type ReactNode } from 'react'

/** 자막이 필요 없는 영상. 한국어 작품이 대부분이라 이것이 처음 값이다. */
export type SubtitleChoice = SubtitleSourceLanguage | null

/** 그 나라 글자로 적은 이름. 영상 속 글자와 견주어 고를 수 있다. */
const NATIVE_NAMES: Readonly<Record<SubtitleSourceLanguage, string>> = {
  ja: '日本語',
  en: 'English',
  zh: '中文',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  th: 'ไทย',
  vi: 'Tiếng Việt',
  auto: '자동으로 알아냅니다',
}

export function SubtitleLanguageField({
  value,
  onChange,
  allowNone = false,
  disabled = false,
}: {
  /** 아직 고르지 않았으면 undefined. */
  readonly value: SubtitleChoice | undefined
  readonly onChange: (value: SubtitleChoice) => void
  readonly allowNone?: boolean
  readonly disabled?: boolean
}): ReactNode {
  const name = useId()
  const options: readonly {
    readonly value: SubtitleChoice
    readonly label: string
    readonly native: string
  }[] = [
    ...(allowNone
      ? [{ value: null, label: '한국어', native: '자막 없음' }]
      : []),
    ...SUBTITLE_SOURCE_LANGUAGES.map((language) => ({
      value: language,
      label: language === 'auto' ? '그 외' : subtitleLanguageLabel(language),
      native: NATIVE_NAMES[language],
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
            <span>
              {option.label}
              <small
                lang={
                  option.value === 'auto'
                    ? undefined
                    : (option.value ?? undefined)
                }
              >
                {option.native}
              </small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
