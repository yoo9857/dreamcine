import React, { type ReactNode } from 'react'

import {
  PLAYBACK_RATES,
  type PlayerEngine,
  type PlayerState,
} from './engine/player-engine'
import { SettingsIcon } from './PlayerIcons'
import { PlayerChoices, PlayerMenu } from './PlayerMenu'

const AUTO = -1

export function SettingsMenu({
  engine,
  state,
  onOpenChange,
}: {
  readonly engine: PlayerEngine
  readonly state: PlayerState
  readonly onOpenChange: (open: boolean) => void
}): ReactNode {
  // 같은 높이가 두 번 있으면 전송량이 큰 것만 남긴다. 고를 때는 숫자만 보인다.
  const levels = [...state.levels]
    .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate)
    .filter((level, at, all) => all[at - 1]?.height !== level.height)
  return (
    <PlayerMenu
      label="재생 설정"
      title="재생 설정"
      className="ilog-player-settings-button"
      face={<SettingsIcon />}
      onOpenChange={onOpenChange}
    >
      {levels.length < 2 ? null : (
        <PlayerChoices
          legend="화질"
          layout="list"
          value={state.currentLevel}
          choices={[
            {
              value: AUTO,
              label:
                state.currentLevel === AUTO && state.height !== null
                  ? `자동 (${String(state.height)}p)`
                  : '자동',
            },
            ...levels.map((level) => ({
              value: level.index,
              label: `${String(level.height)}p`,
            })),
          ]}
          onChange={(level) => {
            engine.setLevel(level)
          }}
        />
      )}
      <PlayerChoices
        legend="재생 속도"
        layout="row"
        value={state.playbackRate}
        choices={PLAYBACK_RATES.map((rate) => ({
          value: rate,
          label: `${String(rate)}x`,
        }))}
        onChange={(rate) => {
          engine.setPlaybackRate(rate)
        }}
      />
    </PlayerMenu>
  )
}
