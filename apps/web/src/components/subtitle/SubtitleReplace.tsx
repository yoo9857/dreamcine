import { LIMITS } from '@aidream/core'
import { Button } from '@aidream/ui'
import React, { useState, type ReactNode, type SubmitEvent } from 'react'

import { countWord, type DraftCue } from './subtitle-draft'

/** 이름 하나가 잘못 들리면 수십 줄이 똑같이 틀린다. 한 번에 고친다. */
export function SubtitleReplace({
  cues,
  onReplace,
}: {
  readonly cues: readonly DraftCue[]
  readonly onReplace: (from: string, to: string) => void
}): ReactNode {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const found = countWord(cues, from.trim())
  const submit = (event: SubmitEvent): void => {
    event.preventDefault()
    if (found === 0 || to.trim() === '') return
    onReplace(from.trim(), to.trim())
    setFrom('')
    setTo('')
  }
  return (
    <form className="studio-subtitle-replace" onSubmit={submit}>
      <label>
        <span>지금 이름</span>
        <input
          autoFocus
          value={from}
          maxLength={LIMITS.SUBTITLE_CUE_MAX_LEN}
          onChange={(event) => {
            setFrom(event.target.value)
          }}
        />
      </label>
      <label>
        <span>바꿀 이름</span>
        <input
          value={to}
          maxLength={LIMITS.SUBTITLE_CUE_MAX_LEN}
          onChange={(event) => {
            setTo(event.target.value)
          }}
        />
      </label>
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        disabled={found === 0 || to.trim() === ''}
      >
        {String(found)}곳 바꾸기
      </Button>
    </form>
  )
}
