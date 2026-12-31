import type { ErrorCode } from '@aidream/core'
import type HlsType from 'hls.js'

import { readStoredNumber, writeStored } from './stored'

export interface PlayerLevel {
  readonly index: number
  readonly height: number
  readonly bitrate: number
}

/** 혼자서도 풀 수 있는 소리 한 조각. */
export interface SoundChunk {
  readonly bytes: Uint8Array<ArrayBuffer>
  readonly startSec: number
}

export interface StreamOptions {
  readonly url: string
  readonly startAtSec: number
  readonly onLevels: (levels: readonly PlayerLevel[]) => void
  /** 지금 화면에 나오는 화질. */
  readonly onHeight: (height: number) => void
  readonly onReconnecting: (reconnecting: boolean) => void
  /** 디코더를 다시 붙이면 브라우저가 영상을 멈춘다. 이어서 틀 책임은 엔진에 있다. */
  readonly onReattached: () => void
  readonly onFail: (code: ErrorCode) => void
  readonly onSound?: ((chunk: SoundChunk) => void) | undefined
}

export interface Stream {
  /** -1 은 자동. */
  readonly setLevel: (index: number) => void
  /** 보기 시작한 사람에게만 넉넉히 받아 둔다. */
  readonly fillBuffer: () => void
  readonly close: () => void
}

const BANDWIDTH_KEY = 'aidream.player.bandwidth'
const MIN_BANDWIDTH = 300_000
const MAX_BANDWIDTH = 20_000_000
/** 아무것도 모를 때. 가벼운 화질로 시작하고 첫 조각으로 바로 다시 잰다. */
const UNKNOWN_BANDWIDTH = 1_500_000
/** 누르지 않은 영상까지 30초씩 받으면 서버와 시청자의 데이터가 샌다. */
const IDLE_BUFFER_SEC = 6
const PLAYING_BUFFER_SEC = 30
/** 자막 편집기는 받은 소리로 파형을 그린다. 만든 사람만 여는 화면이라 넉넉히 둔다. */
const LISTENING_BUFFER_SEC = 60
export const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000] as const
const MEDIA_RETRY_WINDOW_MS = 30_000
const NETWORK_MEDIA_ERROR = 2

/** 조각을 푸는 일꾼. 화면 그리는 줄에서 떨어져 돈다. */
const WORKER_URL = new URL('hls.js/dist/hls.worker.js', import.meta.url).href

function loadHls(): Promise<{ default: typeof HlsType }> {
  return import('hls.js/light')
}

/**
 * 화면이 살아나기를 기다리지 않고 엔진과 일꾼부터 받아 둔다. 일꾼은 그냥 두면 첫
 * 조각이 도착한 뒤에야 받기 시작해 그만큼 첫 장면이 늦는다.
 */
export function warmUp(): void {
  void loadHls().catch(() => undefined)
  void fetch(WORKER_URL).catch(() => undefined)
}

/** 데이터 절약을 켠 사람에게는 누르기 전까지 한 조각도 보내지 않는다. */
function savesData(): boolean {
  const { connection } = navigator as Navigator & {
    readonly connection?: { readonly saveData?: boolean }
  }
  return connection?.saveData === true
}

/** 지난번에 잰 속도로 시작 화질을 고른다. 첫 조각을 저화질로 받아 보지 않아도 된다. */
function expectedBandwidth(): number {
  const stored = readStoredNumber(BANDWIDTH_KEY, MIN_BANDWIDTH, MAX_BANDWIDTH)
  if (stored !== null) return stored
  const { connection } = navigator as Navigator & {
    readonly connection?: { readonly downlink?: number }
  }
  const downlink = (connection?.downlink ?? 0) * 1_000_000 * 0.8
  return downlink >= MIN_BANDWIDTH ? downlink : UNKNOWN_BANDWIDTH
}

/** 소리 조각은 머리말과 붙어 있어야 풀린다. 머리말은 'ftyp' 으로 시작한다. */
function isInitSegment(data: Uint8Array): boolean {
  return String.fromCharCode(...data.subarray(4, 8)) === 'ftyp'
}

/** 끊기면 기다렸다가 다시 잇는다. 인터넷이 꺼져 있으면 켜질 때까지 세지 않는다. */
function createReconnector(
  options: StreamOptions,
  connect: () => void,
): {
  readonly lost: (code: ErrorCode) => void
  readonly restored: () => void
  readonly stop: () => void
} {
  let attempts = 0
  /** 인터넷이 꺼져 기다린 것은 횟수에 세지 않으므로 따로 적어 둔다. */
  let trying = false
  let timer: ReturnType<typeof setTimeout> | null = null
  const stop = (): void => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    window.removeEventListener('online', connect)
  }
  return {
    stop,
    lost: (code) => {
      stop()
      trying = true
      if (!navigator.onLine) {
        options.onReconnecting(true)
        window.addEventListener('online', connect, { once: true })
        return
      }
      const delay = RETRY_DELAYS_MS[attempts]
      if (delay === undefined) {
        options.onFail(code)
        return
      }
      attempts += 1
      options.onReconnecting(true)
      timer = setTimeout(connect, delay)
    },
    restored: () => {
      if (!trying) return
      trying = false
      attempts = 0
      stop()
      options.onReconnecting(false)
    },
  }
}

function openWithHls(
  Hls: typeof HlsType,
  video: HTMLVideoElement,
  options: StreamOptions,
): Stream {
  const listening = options.onSound !== undefined
  const waits = savesData() && !listening
  const hls = new Hls({
    // 경로를 주지 않으면 이 판의 hls.js 는 일꾼을 만들지 못하고 조용히 화면 쪽에서
    // 푼다.
    workerPath: WORKER_URL,
    capLevelToPlayerSize: true,
    startPosition: options.startAtSec > 0 ? options.startAtSec : -1,
    autoStartLoad: !waits,
    maxBufferLength: listening ? LISTENING_BUFFER_SEC : IDLE_BUFFER_SEC,
    maxMaxBufferLength: LISTENING_BUFFER_SEC,
    // maxBufferLength 는 상한이 아니라 '적어도 이만큼' 이다. 용량 기준을 0 으로
    // 두지 않으면 60MB 가 찰 때까지, 곧 60초를 앞서 받는다.
    maxBufferSize: 0,
    backBufferLength: 30,
    abrEwmaDefaultEstimate: expectedBandwidth(),
    // 켜 두면 첫 조각을 재는 데만 쓰고 버린 뒤 같은 조각을 다시 받는다.
    testBandwidth: false,
  })
  let asked = false
  let closed = false
  const close = (): void => {
    if (closed) return
    closed = true
    reconnector.stop()
    hls.destroy()
  }
  const fail = (code: ErrorCode): void => {
    close()
    options.onFail(code)
  }
  const reconnector = createReconnector({ ...options, onFail: fail }, () => {
    // 목록조차 못 받았으면 이어 받을 것이 없으므로 처음부터 부른다.
    if (hls.levels.length === 0) hls.loadSource(options.url)
    // 첫 조각도 못 받았으면 hls.js 는 이어볼 자리를 잊고 0초부터 받는다.
    else hls.startLoad(received ? -1 : hls.config.startPosition)
  })
  let received = false
  let mediaRetries = 0
  let lastMediaRetry = 0
  const recoverMedia = (): void => {
    const now = Date.now()
    if (now - lastMediaRetry > MEDIA_RETRY_WINDOW_MS) mediaRetries = 0
    lastMediaRetry = now
    mediaRetries += 1
    if (mediaRetries > 2) {
      fail('E_PLAYER_MEDIA_ERROR')
      return
    }
    if (mediaRetries === 2) hls.swapAudioCodec()
    hls.recoverMediaError()
    options.onReattached()
  }

  hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
    options.onLevels(
      data.levels.map((level, index) => ({
        index,
        height: Math.min(level.width, level.height),
        bitrate: level.bitrate,
      })),
    )
  })
  hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
    const level = hls.levels[data.level]
    if (level !== undefined)
      options.onHeight(Math.min(level.width, level.height))
  })
  hls.on(Hls.Events.FRAG_BUFFERED, () => {
    received = true
    reconnector.restored()
    if (Number.isFinite(hls.bandwidthEstimate))
      writeStored(BANDWIDTH_KEY, String(Math.round(hls.bandwidthEstimate)))
  })
  const { onSound } = options
  if (onSound !== undefined) {
    let head: Uint8Array | null = null
    hls.on(Hls.Events.BUFFER_APPENDING, (_event, { type, data, frag }) => {
      if (type !== 'audio') return
      if (isInitSegment(data)) {
        head = data.slice()
        return
      }
      if (head === null) return
      const bytes = new Uint8Array(head.length + data.length)
      bytes.set(head)
      bytes.set(data, head.length)
      onSound({
        bytes,
        startSec: frag.elementaryStreams.audio?.startPTS ?? frag.start,
      })
    })
  }
  hls.on(Hls.Events.ERROR, (_event, data) => {
    if (!data.fatal || closed) return
    if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
      recoverMedia()
      return
    }
    if (data.type !== Hls.ErrorTypes.NETWORK_ERROR) {
      fail('E_PLAYER_MEDIA_ERROR')
      return
    }
    const missing = hls.levels.length === 0
    const status = data.response?.code ?? 0
    // 없는 영상은 기다려도 생기지 않는다.
    if (missing && status >= 400 && status < 500)
      fail('E_PLAYER_MANIFEST_ERROR')
    else reconnector.lost(missing ? 'E_PLAYER_MANIFEST_ERROR' : 'E_OFFLINE')
  })
  hls.loadSource(options.url)
  hls.attachMedia(video)

  return {
    close,
    fillBuffer: () => {
      if (!listening) hls.config.maxBufferLength = PLAYING_BUFFER_SEC
      if (waits && !asked) hls.startLoad(hls.config.startPosition)
      asked = true
    },
    setLevel: (index) => {
      // 받아 둔 것을 버리지 않고 다음 조각부터 바꾼다. 화면이 끊기지 않는다.
      hls.nextLevel = index
    },
  }
}

/** hls.js 를 쓸 수 없는 아이폰은 브라우저가 직접 재생한다. 화질은 고를 수 없다. */
function openNative(video: HTMLVideoElement, options: StreamOptions): Stream {
  let position = options.startAtSec
  const connect = (): void => {
    video.src = options.url
    video.load()
    options.onReattached()
  }
  const reconnector = createReconnector(options, connect)
  const onError = (): void => {
    if (video.currentTime > 0) position = video.currentTime
    if (video.error?.code === NETWORK_MEDIA_ERROR) reconnector.lost('E_OFFLINE')
    else options.onFail('E_PLAYER_MEDIA_ERROR')
  }
  const onMetadata = (): void => {
    if (position > 0 && position < video.duration) video.currentTime = position
    if (video.videoHeight > 0)
      options.onHeight(Math.min(video.videoWidth, video.videoHeight))
  }
  const onReady = (): void => {
    reconnector.restored()
  }
  video.addEventListener('error', onError)
  video.addEventListener('loadedmetadata', onMetadata)
  video.addEventListener('canplay', onReady)
  video.src = options.url
  return {
    setLevel: () => undefined,
    fillBuffer: () => undefined,
    close: () => {
      reconnector.stop()
      video.removeEventListener('error', onError)
      video.removeEventListener('loadedmetadata', onMetadata)
      video.removeEventListener('canplay', onReady)
    },
  }
}

/** 이 브라우저에서 영상을 열 방법이 없으면 null. */
export async function openStream(
  video: HTMLVideoElement,
  options: StreamOptions,
  cancelled: () => boolean,
): Promise<Stream | null> {
  const { default: Hls } = await loadHls()
  if (cancelled()) return null
  if (Hls.isSupported()) return openWithHls(Hls, video, options)
  if (video.canPlayType('application/vnd.apple.mpegurl') !== '')
    return openNative(video, options)
  options.onFail('E_PLAYER_UNSUPPORTED')
  return null
}
