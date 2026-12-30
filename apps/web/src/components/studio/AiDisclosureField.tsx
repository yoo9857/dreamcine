'use client'

import { Textarea } from '@aidream/ui'
import React, { useId, useState, type ReactNode } from 'react'

import {
  AI_TOOLS,
  disclosureOverhead,
  formatDisclosure,
  readDisclosure,
} from '@/src/lib/ai-disclosure'

export interface AiDisclosureFieldProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly error?: string
}

export function AiDisclosureField({
  value,
  onChange,
  error,
}: AiDisclosureFieldProps): ReactNode {
  const { tools, details } = readDisclosure(value)
  const hintId = useId()
  const [selectionError, setSelectionError] = useState<string | null>(null)
  const overhead = disclosureOverhead(tools)
  const update = (nextTools: readonly string[], nextDetails: string): void => {
    const next = formatDisclosure(nextTools, nextDetails)
    if (next.length > 500) {
      setSelectionError(
        '제작 표기는 도구명을 포함해 500자까지입니다. 설명을 줄인 뒤 도구를 선택해 주세요.',
      )
      return
    }
    setSelectionError(null)
    onChange(next)
  }
  return (
    <div className="studio-ai-disclosure">
      <fieldset className="studio-ai-tools" aria-describedby={hintId}>
        <legend>
          사용한 AI 도구 <span>여러 개 선택 가능</span>
        </legend>
        <div className="studio-ai-tool-options">
          {[
            ...AI_TOOLS,
            ...tools.filter((tool) => !AI_TOOLS.includes(tool)),
          ].map((tool) => (
            <button
              key={tool}
              type="button"
              aria-pressed={tools.includes(tool)}
              onClick={() => {
                update(
                  tools.includes(tool)
                    ? tools.filter((selected) => selected !== tool)
                    : [...tools, tool],
                  details,
                )
              }}
            >
              {tool}
            </button>
          ))}
        </div>
        <p id={hintId}>
          실제로 사용한 도구를 선택하거나 아래에 직접 입력하세요.
        </p>
      </fieldset>
      <input type="hidden" name="aiDisclosure" value={value} />
      <Textarea
        label="AI 제작 표기"
        name="aiDisclosureDetails"
        required={tools.length === 0}
        rows={2}
        maxLength={Math.max(0, 500 - overhead)}
        value={details}
        placeholder="그 외 AI 도구나 제작 설명을 입력하세요"
        onChange={(event) => {
          update(tools, event.target.value)
        }}
        hint={
          tools.length === 0
            ? '도구 선택 또는 직접 입력 중 하나는 필요합니다.'
            : '도구 선택 완료 · 추가 설명은 선택 사항입니다.'
        }
        {...(error === undefined ? {} : { error })}
      />
      {selectionError === null ? null : (
        <p role="alert" className="studio-registration-error">
          {selectionError}
        </p>
      )}
    </div>
  )
}
