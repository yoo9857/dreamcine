import React, { useState, type ReactNode } from 'react'

import {
  AI_TOOL_GROUPS,
  cleanToolName,
  toolKey,
  TOOLS_MAX,
} from '@/src/lib/ai-disclosure'

import { ChipPicker } from './ChipPicker'
import styles from './upload-flow.module.css'
import type { ReleaseFlow } from './use-release-flow'

/** 3. AI 도구. 한 번 고르면 다음부터는 건너뛴다. */
export function ToolsCard({
  flow,
  onBack,
  onNext,
}: {
  readonly flow: ReleaseFlow
  readonly onBack: () => void
  readonly onNext: () => void
}): ReactNode {
  const { draft } = flow
  const [asked, setAsked] = useState(false)
  const empty = draft.tools.length === 0
  return (
    <form
      className={styles.tools}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setAsked(true)
        if (!empty) onNext()
      }}
    >
      <div>
        <h2 tabIndex={-1}>어떤 AI로 만들었나요</h2>
        {asked && empty ? (
          <p role="alert">하나 이상 골라야 넘어갈 수 있어요.</p>
        ) : (
          <p>쓴 것을 모두 골라주세요. 다음부터는 묻지 않아요.</p>
        )}
      </div>
      <ChipPicker
        label="AI 도구"
        groups={AI_TOOL_GROUPS}
        value={draft.tools}
        max={TOOLS_MAX}
        placeholder="다른 도구 이름"
        keyOf={toolKey}
        clean={cleanToolName}
        onChange={(tools) => {
          flow.setDraft({ tools })
        }}
      />
      <div className={styles.actions}>
        <button type="button" className={styles.textButton} onClick={onBack}>
          이전
        </button>
        <button type="submit" className={styles.primaryButton}>
          다음
        </button>
      </div>
    </form>
  )
}
