import React, { type ReactNode } from 'react'

import type { SubtitleSize } from '@/src/hooks/use-subtitles'

/** 화면 낭독기는 영상 소리와 겹치므로 자막을 읽지 않는다. */
export function SubtitleOverlay({
  language,
  size,
  text,
}: {
  readonly language: string | null
  readonly size: SubtitleSize
  readonly text: string | null
}): ReactNode {
  if (language === null || text === null) return null
  return (
    <div className="ilog-player-subtitle" data-size={size} aria-hidden="true">
      <p lang={language} dir="auto">
        <span>{text}</span>
      </p>
    </div>
  )
}
