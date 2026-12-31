'use client'

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'

import { clock, spokenClock } from './clock'
import type { PlayerEngine } from './engine/player-engine'
import { parseSeekFrames, type SeekFrame } from './seek-frames'

export interface PlayerTimelineProps {
  readonly engine: PlayerEngine
  readonly video: HTMLVideoElement | null
  readonly durationSec: number
  /** 보이지 않을 때는 그리지 않는다. */
  readonly live: boolean
  readonly spriteUrl?: string | undefined
  readonly spriteVttUrl?: string | undefined
  readonly onScrub: (scrubbing: boolean) => void
}

function bufferedUntil(video: HTMLVideoElement): number {
  for (let index = 0; index < video.buffered.length; index += 1)
    if (
      video.buffered.start(index) <= video.currentTime + 0.1 &&
      video.buffered.end(index) >= video.currentTime
    )
      return video.buffered.end(index)
  return video.currentTime
}

function isBuffered(video: HTMLVideoElement, positionSec: number): boolean {
  for (let index = 0; index < video.buffered.length; index += 1)
    if (
      video.buffered.start(index) <= positionSec &&
      video.buffered.end(index) >= positionSec
    )
      return true
  return false
}

/** 막대 전체를 밀어서 채운다. 크기를 바꾸지 않으므로 화면을 다시 재지 않는다. */
/** 막대를 다시 그리는 간격의 양 끝. */
const FASTEST_STEP_MS = 33
const SLOWEST_STEP_MS = 500

function slide(element: HTMLElement | null, fraction: number): void {
  if (element !== null)
    element.style.transform = `translateX(${String((Math.min(1, Math.max(0, fraction)) - 1) * 100)}%)`
}

function useSeekFrames(url: string | undefined): readonly SeekFrame[] {
  const [frames, setFrames] = useState<readonly SeekFrame[]>([])
  useEffect(() => {
    setFrames([])
    if (url === undefined) return
    const abort = new AbortController()
    void fetch(url, { signal: abort.signal })
      .then(async (response) => (response.ok ? response.text() : ''))
      .then((vtt) => {
        if (!abort.signal.aborted) setFrames(parseSeekFrames(vtt))
      })
      .catch(() => undefined)
    return () => {
      abort.abort()
    }
  }, [url])
  return frames
}

function SeekPreview({
  positionSec,
  fraction,
  spriteUrl,
  frame,
}: {
  readonly positionSec: number
  readonly fraction: number
  readonly spriteUrl: string | undefined
  readonly frame: SeekFrame | undefined
}): ReactNode {
  const pictured = spriteUrl !== undefined && frame !== undefined
  return (
    <output
      className="ilog-player-seek-preview"
      data-pictured={pictured}
      aria-label="탐색 미리보기"
      style={{ '--at': `${String(fraction * 100)}%` } as CSSProperties}
    >
      {pictured ? (
        <i
          style={{
            backgroundImage: `url("${spriteUrl}")`,
            backgroundPosition: `-${String(frame.x)}px -${String(frame.y)}px`,
            width: frame.width,
            height: frame.height,
          }}
        />
      ) : null}
      <span>{clock(positionSec)}</span>
    </output>
  )
}

export function PlayerTimeline({
  engine,
  video,
  durationSec,
  live,
  spriteUrl,
  spriteVttUrl,
  onScrub,
}: PlayerTimelineProps): ReactNode {
  const duration = Math.max(durationSec, 1)
  const input = useRef<HTMLInputElement>(null)
  const played = useRef<HTMLElement>(null)
  const buffered = useRef<HTMLElement>(null)
  const thumb = useRef<HTMLElement>(null)
  /** 끄는 동안의 위치. 손을 떼야 영상이 옮겨진다. */
  const scrub = useRef<number | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const frames = useSeekFrames(spriteVttUrl)

  const paint = useCallback((): void => {
    if (video === null) return
    const at = scrub.current ?? engine.position()
    slide(played.current, at / duration)
    slide(thumb.current, at / duration)
    slide(buffered.current, bufferedUntil(video) / duration)
  }, [duration, engine, video])

  // 재생 중에는 막대가 1픽셀 움직일 때마다 그린다. 화면 주사율로 그리면 눈에는
  // 같은데 일은 몇 배다. React 를 거치지 않고, 컨트롤이 숨어 있으면 이 일도 쉰다.
  useEffect(() => {
    if (video === null || !live) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let width = 0
    const measure = (): void => {
      width = (input.current?.clientWidth ?? 0) * window.devicePixelRatio
    }
    const step = (): void => {
      paint()
      const pixelMs = (duration * 1000) / Math.max(width, 1)
      timer = setTimeout(
        step,
        Math.min(
          SLOWEST_STEP_MS,
          Math.max(FASTEST_STEP_MS, pixelMs / video.playbackRate),
        ),
      )
    }
    const start = (): void => {
      clearTimeout(timer)
      measure()
      step()
    }
    const stop = (): void => {
      clearTimeout(timer)
      paint()
    }
    paint()
    if (!video.paused) start()
    window.addEventListener('resize', measure)
    video.addEventListener('playing', start)
    video.addEventListener('pause', stop)
    video.addEventListener('seeked', paint)
    video.addEventListener('progress', paint)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', measure)
      video.removeEventListener('playing', start)
      video.removeEventListener('pause', stop)
      video.removeEventListener('seeked', paint)
      video.removeEventListener('progress', paint)
    }
  }, [duration, live, paint, video])

  // 화면 낭독기와 자판이 읽는 값.
  useEffect(() => {
    if (video === null) return
    const describe = (): void => {
      const slider = input.current
      if (slider === null || scrub.current !== null) return
      slider.value = String(engine.position())
      const text = `${spokenClock(engine.position())}, 전체 ${spokenClock(duration)}`
      if (slider.getAttribute('aria-valuetext') !== text)
        slider.setAttribute('aria-valuetext', text)
    }
    describe()
    video.addEventListener('timeupdate', describe)
    video.addEventListener('seeked', describe)
    return () => {
      video.removeEventListener('timeupdate', describe)
      video.removeEventListener('seeked', describe)
    }
  }, [duration, engine, video])

  const commit = useCallback((): void => {
    if (scrub.current === null) return
    const position = scrub.current
    scrub.current = null
    engine.seek(position)
    onScrub(false)
    paint()
  }, [engine, onScrub, paint])

  // React 의 onChange 는 끄는 동안에도 울린다. 손을 뗀 순간은 원래의 'change' 다.
  useEffect(() => {
    const slider = input.current
    if (slider === null) return
    slider.addEventListener('change', commit)
    return () => {
      slider.removeEventListener('change', commit)
    }
  }, [commit])

  // 끌다가 처음 자리로 돌아오면 'change' 가 울리지 않는다.
  const release = (event: PointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'touch') setPreview(null)
    requestAnimationFrame(commit)
  }

  return (
    <div
      className="ilog-player-timeline"
      onPointerMove={(event) => {
        // 손가락은 끄는 동안에만 미리 보여 준다. 그 위치는 아래 입력이 알려 준다.
        if (event.pointerType === 'touch') return
        const box = event.currentTarget.getBoundingClientRect()
        const across = (event.clientX - box.left) / box.width
        setPreview(Math.min(1, Math.max(0, across)) * duration)
      }}
      onPointerLeave={() => {
        if (scrub.current === null) setPreview(null)
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div className="ilog-player-track" aria-hidden="true">
        <i ref={buffered} className="ilog-player-buffered" />
        <i ref={played} className="ilog-player-played" />
      </div>
      <i ref={thumb} className="ilog-player-thumb" aria-hidden="true" />
      <input
        ref={input}
        type="range"
        aria-label="재생 위치"
        data-player="timeline"
        min={0}
        max={duration}
        step={0.1}
        defaultValue={0}
        onChange={(event) => {
          const position = Number(event.target.value)
          scrub.current = position
          onScrub(true)
          setPreview(position)
          paint()
          // 이미 받은 곳은 바로 보여 준다. 받지 않은 곳은 손을 뗄 때 한 번만 부른다.
          if (video !== null && isBuffered(video, position))
            engine.seek(position)
        }}
      />
      {preview === null ? null : (
        <SeekPreview
          positionSec={preview}
          fraction={preview / duration}
          spriteUrl={spriteUrl}
          frame={frames.find(
            ({ startSec, endSec }) => preview >= startSec && preview < endSec,
          )}
        />
      )}
    </div>
  )
}

/** 1초에 한 번만 글자를 바꾼다. */
export function PlayerClock({
  engine,
  video,
  startAtSec,
  durationSec,
}: {
  readonly engine: PlayerEngine
  readonly video: HTMLVideoElement | null
  readonly startAtSec: number
  readonly durationSec: number
}): ReactNode {
  const now = useRef<HTMLElement>(null)
  // 이후의 글자는 아래에서 직접 바꾼다. React 가 되돌려 쓰지 않게 고정한다.
  const [first] = useState(() => clock(startAtSec))
  useEffect(() => {
    if (video === null) return
    const write = (): void => {
      const text = clock(engine.position())
      if (now.current !== null && now.current.textContent !== text)
        now.current.textContent = text
    }
    write()
    video.addEventListener('timeupdate', write)
    video.addEventListener('seeking', write)
    return () => {
      video.removeEventListener('timeupdate', write)
      video.removeEventListener('seeking', write)
    }
  }, [engine, video])
  return (
    <span className="ilog-player-time">
      <strong ref={now}>{first}</strong>
      <span className="ilog-player-total"> / {clock(durationSec)}</span>
    </span>
  )
}
