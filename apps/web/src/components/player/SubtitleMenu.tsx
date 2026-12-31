import { subtitleLanguageNative } from '@aidream/core'
import React, { type ReactNode } from 'react'

import type {
  SubtitleController,
  SubtitleSize,
} from '@/src/hooks/use-subtitles'
import { SubtitleIcon } from './PlayerIcons'
import { PlayerChoices, PlayerMenu } from './PlayerMenu'

const SIZES: readonly {
  readonly value: SubtitleSize
  readonly label: string
}[] = [
  { value: 'small', label: '작게' },
  { value: 'medium', label: '보통' },
  { value: 'large', label: '크게' },
]

const OFF = 'off'

/**
 * 자막을 고르는 버튼. 자막이 없는 영상에서도 자리를 지키고 없다고 말해 준다 —
 * 버튼이 사라지면 시청자는 자막 기능이 없는 줄 안다.
 */
export function SubtitleMenu({
  subtitles,
  onOpenChange,
}: {
  readonly subtitles: SubtitleController
  readonly onOpenChange: (open: boolean) => void
}): ReactNode {
  const { tracks, language } = subtitles
  const none = tracks.length === 0
  return (
    <PlayerMenu
      label="자막"
      title={none ? '자막 없음' : '자막 (C)'}
      className={`ilog-player-subtitle-button${none ? ' is-empty' : ''}`}
      face={
        <>
          <SubtitleIcon on={language !== null} />
          <span>자막</span>
        </>
      }
      onOpenChange={onOpenChange}
    >
      {none ? (
        <p className="ilog-player-panel-note">
          이 영상에는 등록된 자막이 없습니다.
        </p>
      ) : (
        <>
          <PlayerChoices
            legend="자막"
            layout="list"
            value={language ?? OFF}
            choices={[
              { value: OFF, label: '끄기' },
              ...tracks.map((track) => ({
                value: track.language,
                label: subtitleLanguageNative(track.language),
                lang: track.language,
              })),
            ]}
            onChange={(next) => {
              subtitles.select(next === OFF ? null : next)
            }}
          />
          <PlayerChoices
            legend="글자 크기"
            layout="row"
            value={subtitles.size}
            choices={SIZES}
            onChange={subtitles.setSize}
          />
          {subtitles.failed ? (
            <p className="ilog-player-panel-note" role="status">
              자막을 불러오지 못했습니다.
            </p>
          ) : null}
        </>
      )}
    </PlayerMenu>
  )
}
