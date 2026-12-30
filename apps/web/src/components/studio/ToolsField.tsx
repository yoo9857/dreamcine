'use client'

import { Textarea } from '@aidream/ui'
import React, { useState, type ReactNode } from 'react'

import { ChipPicker } from '@/src/components/upload-flow/ChipPicker'
import {
  AI_TOOL_GROUPS,
  cleanToolName,
  disclosureOverhead,
  formatDisclosure,
  readDisclosure,
  toolKey,
  TOOLS_MAX,
} from '@/src/lib/ai-disclosure'

import styles from './works.module.css'

/** 고른 것만 보여주다가 바꿀 때 올리기 화면과 같은 고르개를 편다. 예전에 글로 적어 둔 설명이 있으면 그것도 고친다. */
export function ToolsField({
  value,
  onChange,
}: {
  readonly value: string
  readonly onChange: (value: string) => void
}): ReactNode {
  const { details, tools } = readDisclosure(value)
  const [described] = useState(details !== '')
  const [open, setOpen] = useState(tools.length === 0)
  return (
    <fieldset className={styles.toolsField}>
      <legend>AI 도구</legend>
      {open ? (
        <ChipPicker
          label="AI 도구"
          groups={AI_TOOL_GROUPS}
          value={tools}
          max={TOOLS_MAX}
          placeholder="다른 도구 이름"
          keyOf={toolKey}
          clean={cleanToolName}
          onChange={(next) => {
            onChange(formatDisclosure(next, details))
          }}
        />
      ) : (
        <p>
          {tools.join(', ')}
          <button
            type="button"
            onClick={() => {
              setOpen(true)
            }}
          >
            바꾸기<span className="sr-only">: AI 도구</span>
          </button>
        </p>
      )}
      {described ? (
        <Textarea
          label="AI 로 만든 부분 설명"
          rows={2}
          maxLength={Math.max(0, 500 - disclosureOverhead(tools))}
          value={details}
          onChange={(event) => {
            onChange(formatDisclosure(tools, event.currentTarget.value))
          }}
        />
      ) : null}
    </fieldset>
  )
}
