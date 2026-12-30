/** 고른 파일을 브라우저 안에서만 들여다본다. 서버로 보내지 않는다. */

export interface VideoFacts {
  readonly durationSec: number
  readonly width: number
  readonly height: number
}

const FRAME_COUNT = 6
const FRAME_LONG_SIDE = 1280
const STEP_TIMEOUT_MS = 4_000

const TYPE_BY_EXTENSION: Readonly<Record<string, string>> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
}

/**
 * Windows 는 MKV 같은 파일의 형식을 빈 값으로 준다. 그대로 보내면 서버가
 * "지원하지 않는 형식" 으로 거절하므로 확장자로 채운다.
 */
export function withVideoType(file: File): File {
  const extension = file.name.split('.').at(-1)?.toLowerCase() ?? ''
  const type = TYPE_BY_EXTENSION[extension]
  if (type === undefined || file.type === type) return file
  return new File([file], file.name, { type, lastModified: file.lastModified })
}

/** 파일 이름을 제목으로 다듬는다. 기계가 붙인 이름이면 비운다. */
export function titleFromFileName(fileName: string): string {
  const base = fileName
    .replace(/\.[^.]+$/u, '')
    .replace(/[_\s]+/gu, ' ')
    .trim()
  const machineMade =
    /^(?:img|vid|dsc|mvi|video|movie|screen ?recording|output|download|final|untitled)?[\s\-0-9().:]*$/iu
  const hashLike = /^[0-9a-f-]{16,}$/iu
  return machineMade.test(base) || hashLike.test(base) ? '' : base.slice(0, 160)
}

const MOOV_LIMIT = 64 * 1024 * 1024

/**
 * 소리 트랙이 있는지 MP4·MOV 의 목차(`moov`)에서 직접 읽는다. 브라우저에
 * 묻는 방법은 제각각이고 늦게 채워져서, 멀쩡한 영상을 막을 수 있다.
 * 목차를 못 찾으면(WebM·MKV 등) `null` 이고, 그때는 서버가 판정한다.
 */
export async function hasSoundTrack(file: Blob): Promise<boolean | null> {
  let offset = 0
  while (offset + 16 <= file.size) {
    const head = new DataView(
      await file.slice(offset, offset + 16).arrayBuffer(),
    )
    const type = String.fromCharCode(
      ...[4, 5, 6, 7].map((at) => head.getUint8(at)),
    )
    const short = head.getUint32(0)
    const size =
      short === 0
        ? file.size - offset
        : short === 1
          ? Number(head.getBigUint64(8))
          : short
    if (size < 8) return null
    if (type === 'moov') {
      if (size > MOOV_LIMIT) return null
      const index = await file.slice(offset, offset + size).arrayBuffer()
      return new TextDecoder('latin1').decode(index).includes('soun')
    }
    offset += size
  }
  return null
}

function once(target: HTMLVideoElement, name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      finish(new Error(`${name} timed out`))
    }, STEP_TIMEOUT_MS)
    const done = (): void => {
      finish()
    }
    const failed = (): void => {
      finish(new Error(`${name} failed`))
    }
    function finish(error?: Error): void {
      window.clearTimeout(timer)
      target.removeEventListener(name, done)
      target.removeEventListener('error', failed)
      if (error === undefined) resolve()
      else reject(error)
    }
    target.addEventListener(name, done)
    target.addEventListener('error', failed)
  })
}

/** 브라우저가 열지 못하는 코덱이면 던진다. 업로드는 그것과 상관없이 된다. */
export async function openVideo(source: string): Promise<HTMLVideoElement> {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  const opened = once(video, 'loadeddata')
  video.src = source
  await opened
  if (video.videoWidth === 0 || !Number.isFinite(video.duration)) {
    throw new Error('video has no picture')
  }
  return video
}

/** 대표 장면 후보. 앞에서 뒤로 고르게 뽑는다. */
export async function readFrames(
  video: HTMLVideoElement,
  isCurrent: () => boolean,
): Promise<readonly string[]> {
  const { duration, videoHeight: height, videoWidth: width } = video
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, FRAME_LONG_SIDE / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('canvas is unavailable')

  const frames: string[] = []
  for (let index = 0; index < FRAME_COUNT && isCurrent(); index += 1) {
    const moved = once(video, 'seeked')
    video.currentTime = (duration * (index + 0.5)) / FRAME_COUNT
    await moved
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    frames.push(canvas.toDataURL('image/jpeg', 0.86))
  }
  video.removeAttribute('src')
  video.load()
  return frames
}
