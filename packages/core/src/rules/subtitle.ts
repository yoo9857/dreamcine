import { LIMITS } from '../limits.js'

/** 사람이 들어 봐야 하는 까닭. 소리가 불분명했거나, 들은 말의 뜻이 통하지 않거나. */
export const SUBTITLE_CHECKS = ['SOUND', 'MEANING'] as const
export type SubtitleCheck = (typeof SUBTITLE_CHECKS)[number]

export interface SubtitleCue {
  readonly startMs: number
  readonly endMs: number
  readonly text: string
  /** 크리에이터에게만 보인다. 시청자가 받는 WebVTT 에는 들어가지 않는다. */
  readonly check?: SubtitleCheck | undefined
}

/** 이보다 짧게 스치는 자막은 읽을 수 없다. */
const MIN_CUE_MS = 200

const CONTROL_EXCEPT_NEWLINE = /[^\P{Cc}\n]/gu

function cleanText(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/\r\n?/gu, '\n')
    .replace(CONTROL_EXCEPT_NEWLINE, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .join('\n')
    .slice(0, LIMITS.SUBTITLE_CUE_MAX_LEN)
}

/**
 * 저장하기 전에 자막을 바로잡는다.
 *
 * 엔진의 시각은 어림값이고 사람의 수정은 순서를 어길 수 있다. 빈 문장을 버리고,
 * 시작 순으로 세우고, 앞 자막이 다음 자막을 덮지 않게 끝을 당긴다. 영상 길이를
 * 넘는 자막은 재생기에서 영원히 켜진 채 남으므로 길이에서 자른다.
 *
 * 사람이 옮기는 자막은 `keepBlank` 로 빈 문장을 남긴다. 시각만 있고 아직 쓰지
 * 않은 문장이라, 버리면 저장할 때마다 할 일이 사라진다.
 */
export function normalizeCues(
  cues: readonly SubtitleCue[],
  durationMs: number,
  { keepBlank = false }: { readonly keepBlank?: boolean } = {},
): readonly SubtitleCue[] {
  const ordered = cues
    .map((cue) => ({
      startMs: Math.max(0, Math.round(cue.startMs)),
      endMs: Math.min(durationMs, Math.round(cue.endMs)),
      text: cleanText(cue.text),
      ...(cue.check === undefined ? {} : { check: cue.check }),
    }))
    .filter(
      (cue) =>
        (keepBlank || cue.text !== '') &&
        cue.startMs < durationMs &&
        cue.endMs > 0,
    )
    .sort((left, right) => left.startMs - right.startMs)

  return ordered.flatMap((cue, index) => {
    const nextStart = ordered[index + 1]?.startMs ?? durationMs
    const endMs = Math.min(cue.endMs, Math.max(nextStart, cue.startMs))
    return endMs - cue.startMs < MIN_CUE_MS ? [] : [{ ...cue, endMs }]
  })
}

function timestamp(ms: number): string {
  const hours = Math.floor(ms / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  const seconds = Math.floor((ms % 60_000) / 1000)
  return (
    [hours, minutes, seconds]
      .map((part) => String(part).padStart(2, '0'))
      .join(':') + `.${String(ms % 1000).padStart(3, '0')}`
  )
}

/** WebVTT 는 `<` 를 태그로, `&` 를 문자 참조로 읽는다. */
function escapeVtt(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function unescapeVtt(text: string): string {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
}

/** 시청자가 받는 파일. 아직 쓰지 않은 문장은 넣지 않는다. */
export function cuesToVtt(cues: readonly SubtitleCue[]): string {
  const blocks = cues
    .filter((cue) => cue.text !== '')
    .map(
      (cue, index) =>
        `${String(index + 1)}\n${timestamp(cue.startMs)} --> ${timestamp(cue.endMs)}\n${escapeVtt(cue.text)}\n`,
    )
  return ['WEBVTT\n', ...blocks].join('\n')
}

const CUE_TIMING =
  /^(?:(\d{2,}):)?(\d{2}):(\d{2})\.(\d{3})[ \t]+-->[ \t]+(?:(\d{2,}):)?(\d{2}):(\d{2})\.(\d{3})/u

function toMs(
  hours: string | undefined,
  minutes: string | undefined,
  seconds: string | undefined,
  millis: string | undefined,
): number {
  return (
    Number(hours ?? 0) * 3_600_000 +
    Number(minutes ?? 0) * 60_000 +
    Number(seconds ?? 0) * 1000 +
    Number(millis ?? 0)
  )
}

/** 재생기가 읽는 쪽. 모르는 블록(NOTE·STYLE)은 건너뛴다. */
export function parseVtt(source: string): readonly SubtitleCue[] {
  return source
    .replace(/\r\n?/gu, '\n')
    .split(/\n{2,}/u)
    .flatMap((block) => {
      const lines = block.split('\n').filter((line) => line !== '')
      const at = lines.findIndex((line) => CUE_TIMING.test(line))
      if (at === -1) return []
      const match = CUE_TIMING.exec(lines[at] ?? '')
      if (match === null) return []
      const text = unescapeVtt(
        lines
          .slice(at + 1)
          .join('\n')
          .replace(/<[^>]*>/gu, ''),
      )
      const startMs = toMs(match[1], match[2], match[3], match[4])
      const endMs = toMs(match[5], match[6], match[7], match[8])
      return text === '' || endMs <= startMs ? [] : [{ startMs, endMs, text }]
    })
}

/** 지금 화면에 띄울 자막. 재생 중 초당 여러 번 불리므로 이진 탐색으로 찾는다. */
export function cueAt(
  cues: readonly SubtitleCue[],
  positionMs: number,
): SubtitleCue | null {
  let low = 0
  let high = cues.length - 1
  while (low <= high) {
    const middle = (low + high) >> 1
    const cue = cues[middle]
    if (cue === undefined) return null
    if (positionMs < cue.startMs) high = middle - 1
    else if (positionMs >= cue.endMs) low = middle + 1
    else return cue
  }
  return null
}
