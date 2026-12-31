'use client'

import Link from 'next/link'
import React, { useEffect, useState, type ReactNode } from 'react'

import { staticMessageFor } from '@/src/lib/error-messages'
import type { PlayerDeed } from '@/src/hooks/use-player-keys'
import { clock } from './clock'
import type { PlayerEngine, PlayerState } from './engine/player-engine'
import { CloseIcon, PlayGlyph, ReplayIcon, VolumeIcon } from './PlayerIcons'

const RESUME_NOTICE_MS = 7_000
/** 몇 초 본 것은 처음부터나 다름없다. */
const WORTH_TELLING_SEC = 10
const NEXT_CARD_SEC = 10

export interface NextEpisode {
  readonly id: string
  readonly title: string
  readonly thumbUrl?: string | undefined
}

/** 방금 한 일을 잠깐 보여 준다. 컨트롤이 숨어 있어도 무엇이 바뀌었는지 안다. */
export function PlayerEcho({
  deed,
  state,
}: {
  readonly deed: (PlayerDeed & { readonly at: number }) | null
  readonly state: PlayerState
}): ReactNode {
  if (deed === null) return null
  if (deed.kind === 'play' || deed.kind === 'pause')
    return (
      <p
        key={deed.at}
        className="ilog-player-echo ilog-player-bezel"
        aria-hidden="true"
      >
        <PlayGlyph running={deed.kind === 'pause'} />
      </p>
    )
  if (deed.kind === 'skip')
    return (
      <p
        key={deed.at}
        className="ilog-player-echo"
        data-side={deed.seconds < 0 ? 'left' : 'right'}
        aria-hidden="true"
      >
        {deed.seconds < 0 ? '−' : '+'}
        {Math.abs(deed.seconds)}초
      </p>
    )
  return (
    <p key={deed.at} className="ilog-player-echo" aria-hidden="true">
      {deed.kind === 'rate' ? (
        `${String(state.playbackRate)}x`
      ) : (
        <>
          <VolumeIcon muted={state.muted} volume={state.volume} />
          {state.muted ? 0 : Math.round(state.volume * 100)}%
        </>
      )}
    </p>
  )
}

/** 이어보기로 들어온 사람에게 어디서 시작하는지 알리고, 처음으로 갈 길을 준다. */
export function ResumeNotice({
  engine,
  startAtSec,
  started,
  playing,
}: {
  readonly engine: PlayerEngine
  readonly startAtSec: number
  /** 재생하기 전에는 막대와 시계가 이미 그 자리를 가리킨다. */
  readonly started: boolean
  readonly playing: boolean
}): ReactNode {
  const [open, setOpen] = useState(startAtSec >= WORTH_TELLING_SEC)
  useEffect(() => {
    if (!open || !playing) return
    const timer = setTimeout(() => {
      setOpen(false)
    }, RESUME_NOTICE_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [open, playing])
  if (!open || !started) return null
  return (
    <div className="ilog-player-resume" role="status">
      <span>{clock(startAtSec)}부터 이어서 봅니다</span>
      <button
        type="button"
        onClick={() => {
          engine.seek(0)
          setOpen(false)
        }}
      >
        처음부터
      </button>
    </div>
  )
}

/** 끝나기 10초 전부터 참. */
function useNearEnd(
  video: HTMLVideoElement | null,
  durationSec: number,
): boolean {
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (video === null) return
    const measure = (): void => {
      const left = durationSec - video.currentTime
      // 30초도 안 되는 영상에서는 거의 처음부터 떠 있게 된다.
      setNear(durationSec >= 30 && left > 0 && left <= NEXT_CARD_SEC)
    }
    video.addEventListener('timeupdate', measure)
    video.addEventListener('seeked', measure)
    return () => {
      video.removeEventListener('timeupdate', measure)
      video.removeEventListener('seeked', measure)
    }
  }, [durationSec, video])
  return near
}

function NextPicture({ next }: { readonly next: NextEpisode }): ReactNode {
  if (next.thumbUrl === undefined) return null
  return (
    <i
      className="ilog-player-next-picture"
      style={{ backgroundImage: `url("${next.thumbUrl}")` }}
    />
  )
}

export function NextEpisodeCard({
  video,
  durationSec,
  next,
  onGo,
}: {
  readonly video: HTMLVideoElement | null
  readonly durationSec: number
  readonly next: NextEpisode
  readonly onGo: () => void
}): ReactNode {
  const near = useNearEnd(video, durationSec)
  const [dismissed, setDismissed] = useState(false)
  if (!near || dismissed) return null
  return (
    <aside className="ilog-player-next" aria-label="다음 화">
      <Link href={`/watch/${next.id}`} onClick={onGo}>
        <NextPicture next={next} />
        <span>
          <small>다음 화</small>
          <strong>{next.title}</strong>
        </span>
      </Link>
      <button
        type="button"
        aria-label="다음 화 안내 닫기"
        onClick={() => {
          setDismissed(true)
        }}
      >
        <CloseIcon />
      </button>
    </aside>
  )
}

export function EndedCard({
  engine,
  next,
  onGo,
}: {
  readonly engine: PlayerEngine
  readonly next: NextEpisode | undefined
  readonly onGo: () => void
}): ReactNode {
  return (
    <aside className="ilog-player-ended" aria-label="재생 완료">
      {next === undefined ? null : (
        <>
          <NextPicture next={next} />
          <small>다음 화</small>
          <h2>{next.title}</h2>
        </>
      )}
      <div>
        {next === undefined ? null : (
          <Link href={`/watch/${next.id}`} onClick={onGo}>
            <PlayGlyph running={false} /> 다음 화 보기
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            engine.seek(0)
            void engine.play()
          }}
        >
          <ReplayIcon /> 다시 보기
        </button>
      </div>
    </aside>
  )
}

export function PlayerFailure({
  engine,
  state,
}: {
  readonly engine: PlayerEngine
  readonly state: PlayerState
}): ReactNode {
  if (state.status !== 'error' || state.errorCode === null) return null
  return (
    <div className="ilog-player-failure" role="alert">
      <p>{staticMessageFor(state.errorCode)}</p>
      {state.errorCode === 'E_PLAYER_UNSUPPORTED' ? null : (
        <button
          type="button"
          onClick={() => {
            engine.retry()
          }}
        >
          <ReplayIcon /> 다시 시도
        </button>
      )}
      <small>{state.errorCode}</small>
    </div>
  )
}
