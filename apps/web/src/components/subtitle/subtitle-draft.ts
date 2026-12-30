import type { SubtitleCheck, SubtitleCue } from '@aidream/core'

export interface DraftCue extends SubtitleCue {
  /** 목록에서 줄을 가리키는 이름. 시각은 고칠 수 있어 열쇠가 못 된다. */
  readonly id: string
  /** 원래 대사. 직접 추가한 문장에는 없다. */
  readonly original: string | null
}

export type DraftProblem = 'EMPTY' | 'ORDER' | 'OVERLAP' | 'OUTSIDE'

export const PROBLEM_TEXT: Readonly<Record<DraftProblem, string>> = {
  EMPTY: '문장이 비어 있습니다. 필요 없으면 지워 주세요.',
  ORDER: '끝나는 시각이 시작보다 빠르거나 너무 짧습니다.',
  OVERLAP: '다음 문장과 시간이 겹칩니다.',
  OUTSIDE: '영상 길이를 벗어났습니다.',
}

export const CHECK_TEXT: Readonly<Record<SubtitleCheck, string>> = {
  SOUND: '잘 들리지 않은 말',
  MEANING: '뜻이 불확실한 문장',
}

/** 서버가 받아 주는 가장 짧은 자막과 같다. */
const MIN_CUE_MS = 200

export function toDraft(
  cues: readonly SubtitleCue[],
  originals: readonly SubtitleCue[],
): readonly DraftCue[] {
  return cues.map((cue, index) => {
    const middle = (cue.startMs + cue.endMs) / 2
    return {
      ...cue,
      id: `cue-${String(index)}`,
      original:
        originals.find(
          (source) => source.startMs <= middle && middle < source.endMs,
        )?.text ?? null,
    }
  })
}

export function sortDraft(cues: readonly DraftCue[]): readonly DraftCue[] {
  return [...cues].sort((left, right) => left.startMs - right.startMs)
}

/** 저장할 수 없는 줄과 그 까닭. 서버가 거절하기 전에 자리에서 알려준다. */
export function draftProblems(
  cues: readonly DraftCue[],
  durationMs: number,
): ReadonlyMap<string, DraftProblem> {
  const problems = new Map<string, DraftProblem>()
  cues.forEach((cue, index) => {
    const next = cues[index + 1]
    if (cue.text.trim() === '') problems.set(cue.id, 'EMPTY')
    else if (cue.endMs - cue.startMs < MIN_CUE_MS) problems.set(cue.id, 'ORDER')
    else if (cue.endMs > durationMs) problems.set(cue.id, 'OUTSIDE')
    else if (next !== undefined && cue.endMs > next.startMs)
      problems.set(cue.id, 'OVERLAP')
  })
  return problems
}

/**
 * 재생 위치에 새 문장을 끼운다. 이미 자막이 있는 자리거나 다음 자막까지 틈이
 * 너무 좁으면 넣을 수 없으므로 null.
 */
export function insertCue(
  cues: readonly DraftCue[],
  positionMs: number,
  durationMs: number,
  id: string,
): readonly DraftCue[] | null {
  const startMs = Math.round(positionMs)
  if (cues.some((cue) => cue.startMs <= startMs && startMs < cue.endMs))
    return null
  const next = cues.find((cue) => cue.startMs > startMs)
  const endMs = Math.min(
    startMs + 2000,
    next?.startMs ?? durationMs,
    durationMs,
  )
  if (endMs - startMs < MIN_CUE_MS) return null
  return sortDraft([...cues, { id, startMs, endMs, text: '', original: null }])
}

/** 새 문장을 어디에도 넣을 수 없을 때 보여 줄 말. */
export const NO_ROOM_TEXT =
  '이 위치에는 이미 자막이 있습니다. 자막이 없는 곳으로 옮겨 주세요.'

/** 재생 위치 다음의 확인할 문장. 끝까지 없으면 처음으로 돌아간다. */
export function nextToCheck(
  cues: readonly DraftCue[],
  positionMs: number,
): DraftCue | null {
  const waiting = cues.filter((cue) => cue.check !== undefined)
  return (
    waiting.find((cue) => cue.startMs > positionMs + 1) ?? waiting[0] ?? null
  )
}

/** 받침 뒤에 오는 조사와 모음 뒤에 오는 조사. */
const PARTICLES: readonly (readonly [closed: string, open: string])[] = [
  ['이랑', '랑'],
  ['이나', '나'],
  ['이야', '야'],
  ['으로', '로'],
  ['은', '는'],
  ['이', '가'],
  ['을', '를'],
  ['과', '와'],
  ['아', '야'],
]

const HANGUL_FIRST = 0xac00
const HANGUL_LAST = 0xd7a3
const RIEUL = 8

/** 마지막 글자의 받침 번호. 한글이 아니면 조사를 어떻게 읽을지 모르므로 null. */
function finalConsonant(word: string): number | null {
  const code = word.codePointAt(word.length - 1) ?? 0
  return code < HANGUL_FIRST || code > HANGUL_LAST
    ? null
    : (code - HANGUL_FIRST) % 28
}

function particleAfter(word: string, particle: string, next: string): string {
  const final = finalConsonant(word)
  if (final === null) return particle
  // '켄타야!' 는 부르는 말이고 '켄타야.' 는 '켄타이다' 이다.
  if (particle === '야' && final !== 0)
    return next === '!' || next === ',' ? '아' : '이야'
  const pair = PARTICLES.find((forms) => forms.includes(particle))
  if (pair === undefined) return particle
  // '서울로' 처럼 ㄹ 받침은 '로' 를 쓴다.
  return final === 0 || (pair[0] === '으로' && final === RIEUL)
    ? pair[1]
    : pair[0]
}

/** 낱말의 시작에서만 찾는다. '렌' 을 바꿀 때 '오렌지' 는 건드리지 않는다. */
function wordPattern(word: string): RegExp {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
  return new RegExp(
    `(?<![가-힣])${escaped}(이(?=[가는를야랑의도만한]))?(?:(${PARTICLES.flat().join('|')})(?![가-힣]))?`,
    'gu',
  )
}

/** 이름을 바꾸고 바로 뒤에 붙은 조사를 새 이름에 맞춘다. '켄타는' → '켄은'. */
export function replaceWord(text: string, from: string, to: string): string {
  if (from === '') return text
  return text.replace(
    wordPattern(from),
    (
      match: string,
      suffix: string | undefined,
      particle: string | undefined,
      offset: number,
    ) => {
      // '지훈이가' 의 '이' 는 받침 있는 이름에만 붙는다.
      if (suffix !== undefined && finalConsonant(to) !== 0)
        return to + suffix + (particle ?? '')
      if (particle === undefined) return to
      return to + particleAfter(to, particle, text[offset + match.length] ?? '')
    },
  )
}

export function countWord(cues: readonly DraftCue[], word: string): number {
  if (word === '') return 0
  const pattern = wordPattern(word)
  return cues.reduce(
    (sum, cue) => sum + (cue.text.match(pattern)?.length ?? 0),
    0,
  )
}

export function clockTenths(ms: number): string {
  const total = Math.max(0, Math.round(ms / 100))
  const minutes = Math.floor(total / 600)
  const seconds = Math.floor((total % 600) / 10)
  return `${String(minutes)}:${String(seconds).padStart(2, '0')}.${String(total % 10)}`
}
