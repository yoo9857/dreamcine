'use client'

import React, { useCallback, useState, type ReactNode } from 'react'
import { preload } from 'react-dom'

import type { ErrorCode } from '@aidream/core'
import '@/src/components/creator/creator-fonts.css'
import { useMediaSession } from '@/src/hooks/use-media-session'
import { usePlayer, type PlayerController } from '@/src/hooks/use-player'
import { usePlayerChrome } from '@/src/hooks/use-player-chrome'
import {
  SKIP_SEC,
  usePlayerKeys,
  type PlayerDeed,
} from '@/src/hooks/use-player-keys'
import { usePlayerReports } from '@/src/hooks/use-player-reports'
import {
  useSubtitles,
  type PlayerSubtitle,
  type SubtitleController,
} from '@/src/hooks/use-subtitles'
import { warmUp, type SoundChunk } from './engine/stream'
import {
  isRunning,
  PlayButton,
  PlayerControls,
  SkipButton,
} from './PlayerControls'
import { WaitingRing } from './PlayerIcons'
import {
  EndedCard,
  NextEpisodeCard,
  PlayerEcho,
  PlayerFailure,
  ResumeNotice,
  type NextEpisode,
} from './PlayerNotices'
import { SubtitleOverlay } from './SubtitleOverlay'

export interface HlsPlayerProps {
  readonly masterUrl: string
  readonly posterUrl?: string | undefined
  readonly startAtSec: number
  readonly durationSec: number
  /** 세로로 찍은 영상. 휴대폰에서는 틀도 세로로 세운다. */
  readonly upright?: boolean
  readonly spriteVttUrl?: string | undefined
  readonly spriteUrl?: string | undefined
  readonly subtitles?: readonly PlayerSubtitle[] | undefined
  /** 영상에서 말하는 언어. 알아듣는 시청자에게는 자막을 켜 두지 않는다. */
  readonly spokenLanguage?: string | undefined
  /** 잠금 화면에 보일 제목과 만든 사람. */
  readonly title?: string | undefined
  readonly artist?: string | undefined
  /** 자막 편집기가 한 문장씩 들려주려고 영상을 직접 다룬다. */
  readonly onVideo?: (video: HTMLVideoElement | null) => void
  /** 재생하려고 이미 받은 소리. 파형을 그리는 데 다시 내려받지 않는다. */
  readonly onSound?: (chunk: SoundChunk) => void
  /** 그림과 자막만 보여 준다. 재생은 바깥의 시간표가 맡는다. */
  readonly bare?: boolean
  readonly autoPlay?: boolean
  readonly onProgress?: (positionSec: number) => void
  readonly onWatchedSeconds?: (total: number) => void
  readonly onEnded?: () => void
  readonly onError?: (code: ErrorCode) => void
  readonly onPause?: (positionSec: number) => void
  readonly nextEpisode?: NextEpisode | undefined
  /** 다음 화로 넘어가기 직전에 부른다. */
  readonly onNext?: () => void
}

const NO_SUBTITLES: readonly PlayerSubtitle[] = []
/** 이 시간 안에 이어서 누르면 -10초, -20초로 더해 보여 준다. */
const ECHO_CHAIN_MS = 900

type Echo = PlayerDeed & { readonly at: number }

if (typeof window !== 'undefined') warmUp()

function addDeed(previous: Echo | null, deed: PlayerDeed): Echo {
  const at = performance.now()
  if (
    deed.kind === 'skip' &&
    previous?.kind === 'skip' &&
    Math.sign(previous.seconds) === Math.sign(deed.seconds) &&
    at - previous.at < ECHO_CHAIN_MS
  )
    return { ...deed, seconds: previous.seconds + deed.seconds, at }
  return { ...deed, at }
}

export function HlsPlayer(props: HlsPlayerProps): ReactNode {
  const { masterUrl, posterUrl, onVideo } = props
  if (posterUrl !== undefined)
    preload(posterUrl, { as: 'image', fetchPriority: 'high' })
  preload(masterUrl, { as: 'fetch', crossOrigin: 'anonymous' })

  const [video, setVideo] = useState<HTMLVideoElement | null>(null)
  const holdVideo = useCallback(
    (element: HTMLVideoElement | null): void => {
      setVideo(element)
      onVideo?.(element)
    },
    [onVideo],
  )
  const controller = usePlayer(video, {
    url: masterUrl,
    startAtSec: props.startAtSec,
    autoPlay: props.autoPlay === true,
    onError: (code) => props.onError?.(code),
    onSound: props.onSound,
  })
  const subtitles = useSubtitles(
    video,
    props.subtitles ?? NO_SUBTITLES,
    props.spokenLanguage,
  )
  usePlayerReports(video, {
    onProgress: (positionSec) => props.onProgress?.(positionSec),
    onWatchedSeconds: (total) => props.onWatchedSeconds?.(total),
    onEnded: () => props.onEnded?.(),
    onPause: props.onPause,
  })
  const View = props.bare === true ? BarePlayer : FullPlayer
  return (
    <View
      {...props}
      controller={controller}
      subtitleControl={subtitles}
      video={video}
      holdVideo={holdVideo}
    />
  )
}

interface ViewProps extends HlsPlayerProps {
  readonly controller: PlayerController
  readonly subtitleControl: SubtitleController
  readonly video: HTMLVideoElement | null
  readonly holdVideo: (element: HTMLVideoElement | null) => void
}

function Screen({
  view,
  onClick,
  onDoubleClick,
}: {
  readonly view: ViewProps
  readonly onClick: () => void
  readonly onDoubleClick?: () => void
}): ReactNode {
  const { controller, subtitleControl } = view
  const { status, reconnecting } = controller.state
  return (
    <>
      <video
        ref={view.holdVideo}
        className="ilog-player-video"
        poster={view.posterUrl}
        playsInline
        preload="metadata"
        aria-label="에피소드 동영상"
        onClick={onClick}
        onDoubleClick={onDoubleClick}
      />
      <SubtitleOverlay
        language={subtitleControl.language}
        size={subtitleControl.size}
        text={subtitleControl.text}
      />
      {status === 'loading' || status === 'buffering' ? (
        <div
          className="ilog-player-buffering"
          role="status"
          aria-label="영상을 불러오는 중"
        >
          <WaitingRing />
          {reconnecting ? <p>연결이 끊겨 다시 잇고 있습니다</p> : null}
        </div>
      ) : null}
      <PlayerFailure engine={controller.engine} state={controller.state} />
    </>
  )
}

/** 자막 편집기의 화면. 글쇠와 시간표는 편집기의 것이다. */
function BarePlayer(view: ViewProps): ReactNode {
  return (
    <div className="ilog-player">
      <Screen
        view={view}
        onClick={() => {
          void view.controller.engine.togglePlayback()
        }}
      />
    </div>
  )
}

function FullPlayer(view: ViewProps): ReactNode {
  const { controller, video, durationSec, nextEpisode } = view
  const { engine, state } = controller
  const [held, setHeld] = useState(false)
  const [echo, setEcho] = useState<Echo | null>(null)
  const [started, setStarted] = useState(false)
  if (!started && state.status === 'playing') setStarted(true)
  const onDeed = useCallback(
    (deed: PlayerDeed): void => {
      // 첫 재생은 큰 버튼이 커지며 사라지는 것으로 충분하다.
      if (started || deed.kind !== 'play')
        setEcho((previous) => addDeed(previous, deed))
    },
    [started],
  )
  usePlayerKeys(engine, video, onDeed)
  useMediaSession(engine, video, {
    title: view.title,
    artist: view.artist,
    posterUrl: view.posterUrl,
  })
  const running = isRunning(state)
  const togglePlayback = (): void => {
    void engine.togglePlayback()
    onDeed({ kind: running ? 'pause' : 'play' })
  }
  const chrome = usePlayerChrome({
    playing: running,
    held,
    onTogglePlayback: togglePlayback,
    onSkip: (direction) => {
      engine.seekBy(direction * SKIP_SEC)
      onDeed({ kind: 'skip', seconds: direction * SKIP_SEC })
    },
  })
  const failed = state.status === 'error'
  const ended = state.status === 'ended'
  const goNext = (): void => view.onNext?.()
  return (
    <div
      className={`ilog-player${chrome.visible ? ' is-controls-visible' : ''}${running ? ' is-playing' : ''}`}
      data-status={state.status}
      data-started={started}
      data-upright={view.upright === true}
      {...chrome.shell}
    >
      <Screen
        view={view}
        onClick={togglePlayback}
        onDoubleClick={() => {
          void engine.toggleFullscreen().catch(() => undefined)
        }}
      />
      <div className="ilog-player-shade" aria-hidden="true" />
      {state.isFullscreen && view.title !== undefined ? (
        <header className="ilog-player-heading">
          <strong>{view.title}</strong>
          {view.artist === undefined ? null : <span>{view.artist}</span>}
        </header>
      ) : null}
      <PlayerEcho deed={echo} state={state} />
      {failed || ended ? null : (
        <div className="ilog-player-center">
          <SkipButton
            engine={engine}
            direction={-1}
            className="ilog-player-center-side"
          />
          <PlayButton
            engine={engine}
            state={state}
            className="ilog-player-center-play"
          />
          <SkipButton
            engine={engine}
            direction={1}
            className="ilog-player-center-side"
          />
        </div>
      )}
      {ended ? (
        <EndedCard engine={engine} next={nextEpisode} onGo={goNext} />
      ) : (
        <>
          <ResumeNotice
            engine={engine}
            startAtSec={view.startAtSec}
            started={started}
            playing={state.status === 'playing'}
          />
          {nextEpisode === undefined ? null : (
            <NextEpisodeCard
              video={video}
              durationSec={durationSec}
              next={nextEpisode}
              onGo={goNext}
            />
          )}
        </>
      )}
      <PlayerControls
        engine={engine}
        state={state}
        video={video}
        startAtSec={view.startAtSec}
        durationSec={durationSec}
        subtitles={view.subtitleControl}
        visible={chrome.visible}
        spriteUrl={view.spriteUrl}
        spriteVttUrl={view.spriteVttUrl}
        onHold={setHeld}
      />
    </div>
  )
}
