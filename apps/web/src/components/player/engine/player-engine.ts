import type { ErrorCode } from '@aidream/core'

import { readStored, readStoredNumber, writeStored } from './stored'
import {
  openStream,
  type PlayerLevel,
  type SoundChunk,
  type Stream,
} from './stream'

export interface PlayerState {
  /** `idle` 은 아직 아무도 재생을 누르지 않은 것. 기다리게 하는 `loading` 과 다르다. */
  readonly status:
    | 'idle'
    | 'loading'
    | 'playing'
    | 'paused'
    | 'buffering'
    | 'ended'
    | 'error'
  readonly volume: number
  readonly muted: boolean
  readonly playbackRate: number
  readonly levels: readonly PlayerLevel[]
  /** 시청자가 고른 화질. -1 은 자동. */
  readonly currentLevel: number
  /** 지금 화면에 나오는 화질. */
  readonly height: number | null
  readonly isFullscreen: boolean
  readonly reconnecting: boolean
  readonly errorCode: ErrorCode | null
}

export interface PlayerSource {
  readonly url: string
  readonly startAtSec: number
  readonly autoPlay: boolean
  readonly onError: (code: ErrorCode) => void
  readonly onSound?: ((chunk: SoundChunk) => void) | undefined
}

export const INITIAL_PLAYER_STATE: PlayerState = {
  status: 'idle',
  volume: 1,
  muted: false,
  playbackRate: 1,
  levels: [],
  currentLevel: -1,
  height: null,
  isFullscreen: false,
  reconnecting: false,
  errorCode: null,
}

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const

const VOLUME_KEY = 'aidream.player.volume'
const MUTED_KEY = 'aidream.player.muted'
const RATE_KEY = 'aidream.player.playback-rate'

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

/** 세워 든 휴대폰에서 가로 영상을 전체 화면으로 열면 화면도 눕힌다. */
async function lockLandscape(): Promise<void> {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (to: 'landscape') => Promise<void>
  }
  try {
    await orientation.lock?.('landscape')
  } catch {
    // 컴퓨터와 아이폰은 눕힐 수 없다. 전체 화면은 그대로 쓴다.
    return
  }
}

/**
 * 영상 하나를 여닫고 다루는 일을 모두 맡는다. 화면(React)은 이 상태를 구독해
 * 그리기만 한다. 1초에 여러 번 바뀌는 재생 위치는 상태에 넣지 않는다 — 넣으면
 * 그때마다 화면 전체를 다시 그린다. 위치가 필요한 곳은 영상에서 직접 읽는다.
 */
export class PlayerEngine {
  #state = INITIAL_PLAYER_STATE
  #video: HTMLVideoElement | null = null
  #stream: Stream | null = null
  #source: PlayerSource | null = null
  /** 여는 도중에 다른 영상으로 바뀌면 앞의 것은 버린다. */
  #opening = 0
  #wantsPlay = false
  /** 이어볼 자리로 옮기기 전까지 영상은 0초라고 답한다. */
  #pendingStart: number | null
  readonly #listeners = new Set<() => void>()

  readonly getState = (): PlayerState => this.#state

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  /** 열기 전에 그려지는 막대도 이어볼 자리를 가리키게 처음부터 알려 준다. */
  constructor(startAtSec = 0) {
    this.#pendingStart = startAtSec > 0 ? startAtSec : null
  }

  /** 지금 자리. 막대와 시계는 이것을 읽는다. */
  readonly position = (): number => {
    const now = this.#video?.currentTime ?? 0
    if (now > 0) this.#pendingStart = null
    return this.#pendingStart ?? now
  }

  attach(video: HTMLVideoElement): () => void {
    this.#video = video
    video.volume = readStoredNumber(VOLUME_KEY, 0, 1) ?? 1
    video.muted = readStored(MUTED_KEY) === 'true'
    const rate = readStoredNumber(RATE_KEY, 0.25, 2) ?? 1
    // 새 영상을 열면 브라우저가 속도를 기본값으로 되돌리므로 기본값도 바꾼다.
    video.defaultPlaybackRate = rate
    video.playbackRate = rate

    const events = new AbortController()
    const on = (name: string, handler: () => void): void => {
      video.addEventListener(name, handler, { signal: events.signal })
    }
    const settle = (): void => {
      if (this.#state.status === 'error') return
      if (this.#wantsPlay && video.paused && !video.ended) void this.play()
      else if (video.paused)
        this.#patch({ status: video.ended ? 'ended' : 'paused' })
    }
    const sync = (): void => {
      this.#patch({
        volume: video.volume,
        muted: video.muted,
        playbackRate: video.playbackRate,
      })
    }
    on('loadeddata', settle)
    on('canplay', settle)
    on('playing', () => {
      this.#wantsPlay = false
      this.#stream?.fillBuffer()
      this.#patch({ status: 'playing', reconnecting: false, errorCode: null })
    })
    on('waiting', () => {
      if (!video.paused) this.#patch({ status: 'buffering' })
    })
    on('pause', () => {
      if (this.#wantsPlay || this.#state.status === 'error') return
      this.#patch({ status: video.ended ? 'ended' : 'paused' })
    })
    on('ended', () => {
      this.#patch({ status: 'ended' })
    })
    on('volumechange', sync)
    on('ratechange', sync)
    document.addEventListener(
      'fullscreenchange',
      () => {
        this.#patch({
          isFullscreen: document.fullscreenElement?.contains(video) === true,
        })
      },
      { signal: events.signal },
    )
    sync()
    return () => {
      events.abort()
      this.#video = null
    }
  }

  open(source: PlayerSource): () => void {
    this.#source = source
    this.#wantsPlay = source.autoPlay
    this.#load(source.startAtSec)
    return () => {
      this.#close()
      this.#source = null
    }
  }

  /** 멈춘 자리에서 다시 연다. */
  retry(): void {
    const video = this.#video
    const source = this.#source
    if (video === null || source === null) return
    const position = this.position()
    this.#close()
    this.#wantsPlay = true
    this.#load(position)
  }

  async play(): Promise<void> {
    const video = this.#video
    if (video === null) return
    if (this.#state.status === 'error') {
      this.retry()
      return
    }
    this.#wantsPlay = true
    this.#stream?.fillBuffer()
    if (this.#state.status === 'idle') this.#patch({ status: 'loading' })
    try {
      await video.play()
    } catch (error: unknown) {
      await this.#onRefused(video, error)
    }
  }

  pause(): void {
    this.#wantsPlay = false
    this.#video?.pause()
    if (this.#state.status === 'loading') this.#patch({ status: 'idle' })
  }

  async togglePlayback(): Promise<void> {
    if (this.isPlaying()) this.pause()
    else await this.play()
  }

  isPlaying(): boolean {
    const video = this.#video
    if (video === null || this.#state.status === 'error') return false
    return this.#state.status === 'loading' || (!video.paused && !video.ended)
  }

  seek(positionSec: number): void {
    const video = this.#video
    if (video === null || !Number.isFinite(video.duration)) return
    this.#pendingStart = null
    video.currentTime = clamp(positionSec, 0, video.duration)
  }

  seekBy(deltaSec: number): void {
    this.seek(this.position() + deltaSec)
  }

  /** 0~9 로 영상의 몇 할 지점으로 간다. */
  seekToTenth(tenth: number): void {
    this.seek(((this.#video?.duration ?? 0) * tenth) / 10)
  }

  setVolume(volume: number): void {
    const video = this.#video
    if (video === null) return
    // 0.1 씩 더하면 0.30000000000000004 가 쌓인다.
    video.volume = Math.round(clamp(volume, 0, 1) * 100) / 100
    video.muted = false
    writeStored(VOLUME_KEY, String(video.volume))
    writeStored(MUTED_KEY, 'false')
  }

  toggleMuted(): void {
    const video = this.#video
    if (video === null) return
    // 음량을 0 까지 내린 뒤 음소거를 풀면 아무 소리도 나지 않아 고장처럼 보인다.
    if (video.muted || video.volume === 0) {
      this.setVolume(video.volume === 0 ? 0.5 : video.volume)
      return
    }
    video.muted = true
    writeStored(MUTED_KEY, 'true')
  }

  setPlaybackRate(rate: number): void {
    const video = this.#video
    if (video === null) return
    const next = clamp(rate, 0.25, 2)
    video.defaultPlaybackRate = next
    video.playbackRate = next
    writeStored(RATE_KEY, String(next))
  }

  setLevel(level: number): void {
    this.#stream?.setLevel(level)
    this.#patch({ currentLevel: level })
  }

  async toggleFullscreen(): Promise<void> {
    const video = this.#video
    if (video === null) return
    if (document.fullscreenElement !== null) {
      await document.exitFullscreen()
      return
    }
    const shell = video.parentElement
    if (shell !== null && typeof shell.requestFullscreen === 'function') {
      await shell.requestFullscreen()
      if (video.videoWidth > video.videoHeight) await lockLandscape()
      return
    }
    // 아이폰은 영상만 전체 화면으로 열 수 있다.
    const phone = video as HTMLVideoElement & {
      webkitEnterFullscreen?: () => void
    }
    phone.webkitEnterFullscreen?.()
  }

  async togglePictureInPicture(): Promise<void> {
    const video = this.#video
    if (video === null) return
    if (document.pictureInPictureElement === video)
      await document.exitPictureInPicture()
    else await video.requestPictureInPicture()
  }

  #load(startAtSec: number): void {
    const video = this.#video
    const source = this.#source
    if (video === null || source === null) return
    this.#opening += 1
    this.#pendingStart = startAtSec > 0 ? startAtSec : null
    const opening = this.#opening
    this.#patch({
      status: this.#wantsPlay ? 'loading' : 'idle',
      levels: [],
      currentLevel: -1,
      height: null,
      reconnecting: false,
      errorCode: null,
    })
    const fail = (code: ErrorCode): void => {
      this.#wantsPlay = false
      this.#patch({ status: 'error', reconnecting: false, errorCode: code })
      source.onError(code)
    }
    void openStream(
      video,
      {
        url: source.url,
        startAtSec,
        onSound: source.onSound,
        onLevels: (levels) => {
          this.#patch({ levels })
        },
        onHeight: (height) => {
          this.#patch({ height })
        },
        onReconnecting: (reconnecting) => {
          this.#patch({ reconnecting })
        },
        onReattached: () => {
          const { status } = this.#state
          if (status === 'playing' || status === 'buffering') void this.play()
        },
        onFail: fail,
      },
      () => opening !== this.#opening,
    )
      .then((stream) => {
        if (opening !== this.#opening) {
          stream?.close()
          return
        }
        this.#stream = stream
        if (this.#wantsPlay) stream?.fillBuffer()
      })
      .catch(() => {
        // 엔진 파일을 받지 못했다. 배포 직후나 끊긴 인터넷에서 생긴다.
        if (opening === this.#opening) fail('E_OFFLINE')
      })
  }

  #close(): void {
    this.#opening += 1
    this.#stream?.close()
    this.#stream = null
    const video = this.#video
    if (video === null) return
    video.removeAttribute('src')
    video.load()
  }

  async #onRefused(video: HTMLVideoElement, error: unknown): Promise<void> {
    // 여는 중에 부른 재생은 새 영상이 붙으면서 취소된다. 준비되면 다시 부른다.
    if (!(error instanceof DOMException) || error.name !== 'NotAllowedError')
      return
    if (this.#source?.autoPlay === true && !video.muted) {
      // 소리 있는 자동 재생은 막는 브라우저가 많다. 고른 음량은 건드리지 않는다.
      video.muted = true
      await this.play()
      return
    }
    this.#wantsPlay = false
    this.#patch({ status: 'paused' })
  }

  #patch(next: Partial<PlayerState>): void {
    const keys = Object.keys(next) as (keyof PlayerState)[]
    if (keys.every((key) => Object.is(this.#state[key], next[key]))) return
    this.#state = { ...this.#state, ...next }
    for (const listener of this.#listeners) listener()
  }
}
