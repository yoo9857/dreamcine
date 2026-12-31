import { LIMITS } from '../limits.js'
import { normalizeCues, type SubtitleCue } from './subtitle.js'

/** `1:02:03,456` · `02:03.4` 처럼 프로그램마다 조금씩 다른 표기를 모두 읽는다. */
const TIME = String.raw`(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?`
const TIMING = new RegExp(String.raw`^\s*${TIME}\s*-{1,2}>\s*${TIME}`, 'u')
/** 글자 모양 태그(`<i>`, `<c.yellow>`, `<00:01.000>`)와 자리 지정(`{\an8}`). */
const STYLE = /<\/?(?:[a-z][^<>]*|\d[\d:.]*)>|\{\\[^{}]*\}/giu
const ENTITIES: Readonly<Record<string, string>> = {
  '&nbsp;': ' ',
  '&lrm;': '',
  '&rlm;': '',
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
}

function toMs(parts: readonly (string | undefined)[]): number {
  const [hours = '0', minutes = '0', seconds = '0', fraction = '0'] = parts
  return (
    Number(hours) * 3_600_000 +
    Number(minutes) * 60_000 +
    Number(seconds) * 1000 +
    Number(fraction.padEnd(3, '0'))
  )
}

function plain(lines: readonly string[]): string {
  return lines
    .map((line) =>
      line
        .replace(STYLE, '')
        .replace(
          /&(?:nbsp|lrm|rlm|lt|gt|amp);/gu,
          (name) => ENTITIES[name] ?? '',
        )
        .trim(),
    )
    .filter((line) => line !== '')
    .join('\n')
}

/**
 * SRT 와 WebVTT 를 함께 읽는다.
 *
 * 빈 줄로 나누지 않고 시각이 적힌 줄을 찾아 나눈다. 빈 줄이 빠졌거나 문장 안에
 * 빈 줄이 있는 파일이 흔하다. 시각 바로 앞 줄은 다음 문장의 번호나 이름이다.
 */
export function parseSubtitleFile(source: string): readonly SubtitleCue[] {
  const lines = source
    .replace(/^\uFEFF/u, '')
    .replace(/\r\n?/gu, '\n')
    .split('\n')
  const starts = lines.flatMap((line, index) =>
    TIMING.test(line) ? [index] : [],
  )
  return starts.flatMap((at, order) => {
    const match = TIMING.exec(lines[at] ?? '')
    if (match === null) return []
    const next = starts[order + 1]
    const body = lines.slice(at + 1, next ?? lines.length)
    if (next !== undefined && isName(body)) body.pop()
    const startMs = toMs(match.slice(1, 5))
    const endMs = toMs(match.slice(5, 9))
    // 메모와 모양 정의는 빈 줄 뒤에서 시작한다.
    const note = body.findIndex(
      (line, index) =>
        body[index - 1]?.trim() === '' &&
        /^(?:NOTE|STYLE|REGION)(?:\s|$)/u.test(line),
    )
    const text = plain(note === -1 ? body : body.slice(0, note))
    return text === '' || endMs <= startMs ? [] : [{ startMs, endMs, text }]
  })
}

/** 마지막 줄이 다음 문장의 이름인가. 번호이거나, 앞에 빈 줄이 있다. */
function isName(body: readonly string[]): boolean {
  const last = body[body.length - 1]?.trim() ?? ''
  return (
    last !== '' && (/^\d+$/u.test(last) || body[body.length - 2]?.trim() === '')
  )
}

export interface ImportedSubtitle {
  readonly cues: readonly SubtitleCue[]
  /** 영상이 끝난 뒤의 문장. 넣을 자리가 없어 뺐다. */
  readonly outside: number
  /** 다음 문장과 거의 동시에 시작해 읽을 틈이 없는 문장. 뺐다. */
  readonly squeezed: number
  /** 한 화면에 담기에 길어 뒤를 자른 문장. */
  readonly shortened: number
}

/** 파일의 문장을 이 영상에 맞춘다. 무엇이 달라졌는지 함께 알려 준다. */
export function fitSubtitle(
  source: readonly SubtitleCue[],
  durationMs: number,
): ImportedSubtitle {
  const inside = [...source]
    .filter((cue) => cue.startMs < durationMs)
    .sort((left, right) => left.startMs - right.startMs)
  // 두 사람이 함께 말하는 장면은 같은 시각의 두 문장으로 적혀 온다.
  const joined = inside.reduce<SubtitleCue[]>((done, cue) => {
    const last = done[done.length - 1]
    if (last?.startMs === cue.startMs)
      done[done.length - 1] = {
        startMs: last.startMs,
        endMs: Math.max(last.endMs, cue.endMs),
        text: `${last.text}\n${cue.text}`,
      }
    else done.push(cue)
    return done
  }, [])
  const cues = normalizeCues(joined, durationMs)
  return {
    cues,
    outside: source.length - inside.length,
    squeezed: joined.length - cues.length,
    shortened: joined.filter(
      (cue) => cue.text.length > LIMITS.SUBTITLE_CUE_MAX_LEN,
    ).length,
  }
}

/** 다른 편집 프로그램에서 이어서 고칠 수 있게 SRT 로 내보낸다. */
export function cuesToSrt(cues: readonly SubtitleCue[]): string {
  return cues
    .filter((cue) => cue.text !== '')
    .map(
      (cue, index) =>
        `${String(index + 1)}\n${stamp(cue.startMs)} --> ${stamp(cue.endMs)}\n${cue.text}\n`,
    )
    .join('\n')
}

function stamp(ms: number): string {
  const two = (value: number): string => String(value).padStart(2, '0')
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, '0')}`
}
