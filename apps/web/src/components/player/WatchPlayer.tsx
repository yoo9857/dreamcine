'use client'

import type { PlaybackResponse } from '@aidream/core'
import React, { useEffect, useState, type ReactNode } from 'react'

import { useWatchProgress } from '@/src/hooks/use-watch-progress'
import { HlsPlayer } from './HlsPlayer'
import type { NextEpisode } from './PlayerNotices'

/** '다음 화' 를 누르고 온 사람은 이미 보겠다고 한 것이다. 다시 누르게 하지 않는다. */
let continuing: string | null = null

export interface WatchPlayerProps {
  /** 재생 정보를 통째로 받는다. 하나씩 옮기면 자막처럼 빠뜨리는 곳이 생긴다. */
  readonly playback: PlaybackResponse
  readonly authenticated: boolean
  readonly title?: string | undefined
  readonly artist?: string | undefined
  readonly nextEpisode?: NextEpisode | undefined
}

export function WatchPlayer({
  playback,
  authenticated,
  title,
  artist,
  nextEpisode,
}: WatchPlayerProps): ReactNode {
  const { episodeId, durationSec } = playback
  const progress = useWatchProgress({ episodeId, authenticated })
  const [autoPlay] = useState(() => continuing === episodeId)
  useEffect(() => {
    continuing = null
  }, [])
  return (
    <HlsPlayer
      key={episodeId}
      masterUrl={playback.masterUrl}
      posterUrl={playback.posterUrl}
      spriteUrl={playback.spriteUrl}
      spriteVttUrl={playback.spriteVttUrl}
      subtitles={playback.subtitles}
      spokenLanguage={playback.spokenLanguage}
      startAtSec={playback.startAtSec}
      durationSec={durationSec}
      upright={playback.renditions.some(({ width, height }) => height > width)}
      title={title}
      artist={artist}
      autoPlay={autoPlay}
      nextEpisode={nextEpisode}
      onNext={() => {
        continuing = nextEpisode?.id ?? null
      }}
      onProgress={progress.report}
      onPause={progress.reportPause}
      onWatchedSeconds={progress.reportWatchedSeconds}
      onEnded={() => {
        progress.reportEnded(durationSec)
      }}
    />
  )
}
