/**
 * 크리에이터가 고를 수 있는 "영상에서 말하는 언어".
 *
 * `auto` 는 엔진이 첫 대사로 판별한다. 여러 언어가 섞인 작품이나 언어를 모르는
 * 경우의 출구이며, 아는 경우에는 직접 고르는 편이 정확하다.
 */
export const SUBTITLE_SOURCE_LANGUAGES = [
  'ja',
  'en',
  'zh',
  'es',
  'fr',
  'de',
  'th',
  'vi',
  'auto',
] as const

export type SubtitleSourceLanguage = (typeof SUBTITLE_SOURCE_LANGUAGES)[number]

/** 지금 만드는 자막의 도착 언어. 시장이 늘면 이 목록이 늘어난다. */
export const SUBTITLE_TARGET_LANGUAGE = 'ko'

const LANGUAGE_LABELS: Readonly<Record<string, string>> = {
  ko: '한국어',
  ja: '일본어',
  en: '영어',
  zh: '중국어',
  es: '스페인어',
  fr: '프랑스어',
  de: '독일어',
  th: '태국어',
  vi: '베트남어',
  auto: '자동 감지',
}

/** 목록 밖의 언어도 엔진이 감지할 수 있다. 그때는 코드를 그대로 보여준다. */
export function subtitleLanguageLabel(language: string): string {
  return LANGUAGE_LABELS[language] ?? language.toUpperCase()
}
