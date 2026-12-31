import { isSubtitleLanguage } from '@aidream/core'

/** 자막을 넣는 방법. */
export type AddMethod = 'files' | 'write' | 'ai'

/** 자막 화면 안의 자리. 주소에 남겨 두어 뒤로 가기와 새로고침이 통한다. */
export type SubtitlePlace =
  | { readonly at: 'home' }
  | { readonly at: 'add' }
  | { readonly at: AddMethod }
  | { readonly at: 'edit'; readonly language: string }

export const HOME: SubtitlePlace = { at: 'home' }

export function readPlace(search: string): SubtitlePlace {
  const query = new URLSearchParams(search)
  const language = query.get('language')
  if (language !== null) return { at: 'edit', language }
  const add = query.get('add')
  switch (add) {
    case null:
      return HOME
    case 'files':
    case 'write':
    case 'ai':
      return { at: add }
    default:
      return { at: 'add' }
  }
}

export function placeSearch(place: SubtitlePlace): string {
  switch (place.at) {
    case 'home':
      return ''
    case 'add':
      return '?add=subtitle'
    case 'edit':
      return `?${new URLSearchParams({ language: place.language }).toString()}`
    case 'files':
    case 'write':
    case 'ai':
      return `?add=${place.at}`
  }
}

export function besideKey(episodeId: string, language: string): string {
  return `aidream.subtitle-beside.${episodeId}.${language}`
}

interface Side {
  readonly language: string
  readonly sentences: number
  readonly blanks: number
}

/**
 * 고치는 자막 옆에 함께 보여 줄 자막. 고른 적이 있으면 그것, 아니면 영상에서
 * 말하는 언어, 한국어 순이다. 쓴 문장이 없는 자막은 볼 것이 없다.
 */
export function sideLanguage(
  tracks: readonly Side[],
  language: string,
  spoken: string,
  chosen: string | null,
): string | null {
  const others = tracks
    .filter(
      (track) => track.language !== language && track.sentences > track.blanks,
    )
    .map((track) => track.language)
  return (
    [chosen, spoken, 'ko'].find(
      (wanted): wanted is string => wanted !== null && others.includes(wanted),
    ) ??
    others[0] ??
    null
  )
}

export function canAdd(language: string, taken: readonly string[]): boolean {
  return isSubtitleLanguage(language) && !taken.includes(language)
}
