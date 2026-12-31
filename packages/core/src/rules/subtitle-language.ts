/**
 * 크리에이터가 고를 수 있는 "영상에서 말하는 언어" 가운데 AI 가 알아듣는 것.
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

/** AI 가 만드는 자막의 도착 언어. 사람이 직접 넣는 자막에는 제한이 없다. */
export const SUBTITLE_TARGET_LANGUAGE = 'ko'

/**
 * 직접 넣을 수 있는 자막 언어: 코드, 한국어 이름, 그 나라 글자로 적은 이름.
 * 많이 쓰는 순서이며 화면도 이 순서로 보여 준다.
 */
const LANGUAGES = [
  ['ko', '한국어', '한국어'],
  ['en', '영어', 'English'],
  ['ja', '일본어', '日本語'],
  ['zh-Hans', '중국어(간체)', '简体中文'],
  ['zh-Hant', '중국어(번체)', '繁體中文'],
  ['es', '스페인어', 'Español'],
  ['pt-BR', '포르투갈어(브라질)', 'Português (Brasil)'],
  ['fr', '프랑스어', 'Français'],
  ['de', '독일어', 'Deutsch'],
  ['id', '인도네시아어', 'Bahasa Indonesia'],
  ['vi', '베트남어', 'Tiếng Việt'],
  ['th', '태국어', 'ไทย'],
  ['hi', '힌디어', 'हिन्दी'],
  ['ar', '아랍어', 'العربية'],
  ['ru', '러시아어', 'Русский'],
  ['tr', '튀르키예어', 'Türkçe'],
  ['it', '이탈리아어', 'Italiano'],
  ['pt', '포르투갈어(유럽)', 'Português (Portugal)'],
  ['pl', '폴란드어', 'Polski'],
  ['nl', '네덜란드어', 'Nederlands'],
  ['ms', '말레이어', 'Bahasa Melayu'],
  ['fil', '필리핀어', 'Filipino'],
  ['uk', '우크라이나어', 'Українська'],
  ['sv', '스웨덴어', 'Svenska'],
  ['da', '덴마크어', 'Dansk'],
  ['nb', '노르웨이어', 'Norsk'],
  ['fi', '핀란드어', 'Suomi'],
  ['cs', '체코어', 'Čeština'],
  ['hu', '헝가리어', 'Magyar'],
  ['ro', '루마니아어', 'Română'],
  ['el', '그리스어', 'Ελληνικά'],
  ['he', '히브리어', 'עברית'],
  ['fa', '페르시아어', 'فارسی'],
  ['ur', '우르두어', 'اردو'],
  ['bn', '벵골어', 'বাংলা'],
  ['ta', '타밀어', 'தமிழ்'],
  ['te', '텔루구어', 'తెలుగు'],
  ['ne', '네팔어', 'नेपाली'],
  ['mn', '몽골어', 'Монгол'],
  ['kk', '카자흐어', 'Қазақша'],
  ['uz', '우즈베크어', 'Oʻzbekcha'],
  ['my', '미얀마어', 'မြန်မာ'],
  ['km', '크메르어', 'ខ្មែរ'],
  ['lo', '라오어', 'ລາວ'],
  ['sw', '스와힐리어', 'Kiswahili'],
] as const

export interface SubtitleLanguage {
  readonly code: string
  readonly label: string
  readonly native: string
}

export const SUBTITLE_LANGUAGES: readonly SubtitleLanguage[] = LANGUAGES.map(
  ([code, label, native]) => ({ code, label, native }),
)

/** 고르는 목록에는 없지만 AI 가 적어 두는 이름. 중국어는 글자를 가리지 않는다. */
const HEARD: readonly SubtitleLanguage[] = [
  { code: 'zh', label: '중국어', native: '中文' },
  { code: 'auto', label: '자동 감지', native: '' },
]

function find(code: string): SubtitleLanguage | undefined {
  return [...SUBTITLE_LANGUAGES, ...HEARD].find(
    (language) => language.code === code,
  )
}

export function isSubtitleLanguage(code: string): boolean {
  return SUBTITLE_LANGUAGES.some((language) => language.code === code)
}

/** 말은 글자로 갈리지 않는다. 영상에서 말하는 언어를 고를 때 쓴다. */
export const SPOKEN_LANGUAGES: readonly SubtitleLanguage[] =
  SUBTITLE_LANGUAGES.flatMap((language) =>
    language.code === 'zh-Hans'
      ? HEARD.filter((heard) => heard.code === 'zh')
      : language.code === 'zh-Hant'
        ? []
        : [language],
  )

/** 목록 밖의 언어도 엔진이 감지할 수 있다. 그때는 코드를 그대로 보여준다. */
export function subtitleLanguageLabel(language: string): string {
  return find(language)?.label ?? language.toUpperCase()
}

/** 시청자가 제 언어를 알아보게 그 나라 글자로 적은 이름. */
export function subtitleLanguageNative(language: string): string {
  return find(language)?.native ?? language.toUpperCase()
}

function base(code: string): string {
  const [first = ''] = code.toLowerCase().split('-')
  if (first === 'no' || first === 'nn') return 'nb'
  return first === 'tl' ? 'fil' : first
}

/** 읽는 글이 갈리는 말. 대만과 홍콩은 번체를, 브라질은 제 나라 표기를 읽는다. */
function written(code: string): string {
  switch (base(code)) {
    case 'zh':
      return /hant|tw|hk|mo/iu.test(code) ? 'zh-hant' : 'zh-hans'
    case 'pt':
      return /br/iu.test(code) ? 'pt-br' : 'pt'
    default:
      return base(code)
  }
}

/** 같은 말인가. 지역과 글자는 따지지 않는다. */
export function sameLanguage(left: string, right: string): boolean {
  return base(left) === base(right)
}

/** 브라우저가 알려 준 언어(`ja-JP`, `zh-TW`)로 읽을 수 있는 자막을 찾는다. */
export function matchLanguage(
  wanted: string,
  available: readonly string[],
): string | null {
  return (
    available.find((code) => code.toLowerCase() === wanted.toLowerCase()) ??
    available.find((code) => written(code) === written(wanted)) ??
    available.find((code) => sameLanguage(code, wanted)) ??
    null
  )
}
