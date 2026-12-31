'use client'

import React, {
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

import { SKIP_SEC } from '@/src/hooks/use-player-keys'
import type { SubtitleController } from '@/src/hooks/use-subtitles'
import type { PlayerEngine, PlayerState } from './engine/player-engine'
import {
  FloatIcon,
  FullscreenIcon,
  PlayGlyph,
  SkipIcon,
  VolumeIcon,
} from './PlayerIcons'
import { PlayerClock, PlayerTimeline } from './PlayerTimeline'
import { SettingsMenu } from './SettingsMenu'
import { SubtitleMenu } from './SubtitleMenu'

export interface PlayerControlsProps {
  readonly engine: PlayerEngine
  readonly state: PlayerState
  readonly video: HTMLVideoElement | null
  readonly startAtSec: number
  readonly durationSec: number
  readonly subtitles: SubtitleController
  readonly visible: boolean
  readonly spriteUrl?: string | undefined
  readonly spriteVttUrl?: string | undefined
  /** 메뉴를 열었거나 막대를 끄는 동안 컨트롤이 사라지지 않게 붙잡는다. */
  readonly onHold: (held: boolean) => void
}

export function isRunning(state: PlayerState): boolean {
  return (
    state.status === 'playing' ||
    state.status === 'buffering' ||
    state.status === 'loading'
  )
}

export function PlayButton({
  engine,
  state,
  className,
}: {
  readonly engine: PlayerEngine
  readonly state: PlayerState
  readonly className: string
}): ReactNode {
  const running = isRunning(state)
  return (
    <button
      type="button"
      className={className}
      aria-label={running ? '일시정지' : '재생'}
      title={running ? '일시정지 (K)' : '재생 (K)'}
      onClick={() => {
        void engine.togglePlayback()
      }}
    >
      <PlayGlyph running={running} />
    </button>
  )
}

export function SkipButton({
  engine,
  direction,
  className,
}: {
  readonly engine: PlayerEngine
  readonly direction: 1 | -1
  readonly className: string
}): ReactNode {
  const seconds = String(SKIP_SEC)
  return (
    <button
      type="button"
      className={`${className} ilog-player-skip`}
      aria-label={`${seconds}초 ${direction < 0 ? '뒤로' : '앞으로'}`}
      title={
        direction < 0 ? `${seconds}초 뒤로 (J)` : `${seconds}초 앞으로 (L)`
      }
      onClick={() => {
        engine.seekBy(direction * SKIP_SEC)
      }}
    >
      <SkipIcon direction={direction} seconds={SKIP_SEC} />
    </button>
  )
}

function Volume({
  engine,
  state,
}: {
  readonly engine: PlayerEngine
  readonly state: PlayerState
}): ReactNode {
  const level = state.muted ? 0 : state.volume
  return (
    <div className="ilog-player-volume">
      <button
        type="button"
        className="ilog-player-button"
        aria-label={level === 0 ? '음소거 해제' : '음소거'}
        title={level === 0 ? '음소거 해제 (M)' : '음소거 (M)'}
        onClick={() => {
          engine.toggleMuted()
        }}
      >
        <VolumeIcon muted={state.muted} volume={state.volume} />
      </button>
      <input
        type="range"
        aria-label="음량"
        min={0}
        max={1}
        step={0.05}
        value={level}
        style={{ '--level': `${String(level * 100)}%` } as CSSProperties}
        onChange={(event) => {
          engine.setVolume(Number(event.target.value))
        }}
      />
    </div>
  )
}

export function PlayerControls(props: PlayerControlsProps): ReactNode {
  const { engine, state, video, onHold } = props
  const [scrubbing, setScrubbing] = useState(false)
  const [choosingSubtitle, setChoosingSubtitle] = useState(false)
  const [setting, setSetting] = useState(false)
  const held = scrubbing || choosingSubtitle || setting
  useEffect(() => {
    onHold(held)
  }, [held, onHold])
  const canFloat =
    video !== null &&
    document.pictureInPictureEnabled &&
    typeof video.requestPictureInPicture === 'function'
  return (
    <div
      className="ilog-player-controls"
      role="group"
      aria-label="영상 재생 컨트롤"
      data-scrubbing={scrubbing}
    >
      <PlayerTimeline
        engine={engine}
        video={video}
        durationSec={props.durationSec}
        live={props.visible}
        spriteUrl={props.spriteUrl}
        spriteVttUrl={props.spriteVttUrl}
        onScrub={setScrubbing}
      />
      <div className="ilog-player-row">
        <PlayButton
          engine={engine}
          state={state}
          className="ilog-player-button ilog-player-bar-only"
        />
        <SkipButton
          engine={engine}
          direction={-1}
          className="ilog-player-button ilog-player-bar-only"
        />
        <SkipButton
          engine={engine}
          direction={1}
          className="ilog-player-button ilog-player-bar-only"
        />
        <Volume engine={engine} state={state} />
        <PlayerClock
          engine={engine}
          video={video}
          startAtSec={props.startAtSec}
          durationSec={props.durationSec}
        />
        <span className="ilog-player-gap" />
        <div className="ilog-player-tools">
          <SubtitleMenu
            subtitles={props.subtitles}
            onOpenChange={setChoosingSubtitle}
          />
          <SettingsMenu
            engine={engine}
            state={state}
            onOpenChange={setSetting}
          />
        </div>
        {canFloat ? (
          <button
            type="button"
            className="ilog-player-button ilog-player-float"
            aria-label="화면 속 화면"
            title="화면 속 화면"
            onClick={() => {
              void engine.togglePictureInPicture().catch(() => undefined)
            }}
          >
            <FloatIcon />
          </button>
        ) : null}
        <button
          type="button"
          className="ilog-player-button ilog-player-fullscreen"
          aria-label={state.isFullscreen ? '전체 화면 종료' : '전체 화면'}
          title={state.isFullscreen ? '전체 화면 종료 (F)' : '전체 화면 (F)'}
          onClick={() => {
            void engine.toggleFullscreen().catch(() => undefined)
          }}
        >
          <FullscreenIcon on={state.isFullscreen} />
        </button>
      </div>
    </div>
  )
}
