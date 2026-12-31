import {
  fitSubtitle,
  LIMITS,
  matchLanguage,
  parseSubtitleFile,
  SUBTITLE_LANGUAGES,
  type ImportedSubtitle,
} from '@aidream/core'

/**
 * UTF-8 이 아닌 옛 자막 파일. 어느 것으로 읽어도 글자는 나오므로, 그 말에서 가장
 * 흔한 글자가 많이 나오는 쪽을 고른다.
 */
const OLD_ENCODINGS: readonly (readonly [name: string, common: RegExp])[] = [
  ['euc-kr', /[이다는을에가고나지하그어도아니요네만의로]/gu],
  ['shift_jis', /[\u3041-\u3093\u30a1-\u30f6]/gu],
  ['gb18030', /[的一是了我不在你有这他们么来说就去]/gu],
  ['big5', /[的一是了我不在你有這他們麼來說就去]/gu],
  ['windows-1251', /[оеаинтсрвлОЕАИНТСРВЛ]/gu],
]
/** 이만큼도 나오지 않으면 그 말이 아니다. */
const COMMON_ENOUGH = 0.12

/**
 * 'é' 처럼 글자 몇 개만 다른 서유럽 말인가. 그런 글자는 홀로 있고, 한 글자를 두
 * 칸에 적는 말이나 러시아어의 글자는 붙어 다닌다.
 */
function isWestern(bytes: Uint8Array): boolean {
  let all = 0
  let alone = 0
  bytes.forEach((byte, index) => {
    if (byte < 0x80) return
    all += 1
    if ((bytes[index - 1] ?? 0) < 0x80 && (bytes[index + 1] ?? 0) < 0x80)
      alone += 1
  })
  return alone > all / 2
}

function decodeWith(name: string, bytes: ArrayBuffer): string | null {
  try {
    return new TextDecoder(name, { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

export function decodeSubtitle(bytes: ArrayBuffer): string {
  const [first, second] = new Uint8Array(bytes.slice(0, 2))
  if (first === 0xff && second === 0xfe)
    return new TextDecoder('utf-16le').decode(bytes)
  if (first === 0xfe && second === 0xff)
    return new TextDecoder('utf-16be').decode(bytes)
  const modern = decodeWith('utf-8', bytes)
  if (modern !== null) return modern
  const western = new TextDecoder('windows-1252').decode(bytes)
  if (isWestern(new Uint8Array(bytes))) return western
  const best = OLD_ENCODINGS.reduce<{ text: string | null; share: number }>(
    (found, [name, common]) => {
      const text = decodeWith(name, bytes)
      if (text === null) return found
      const foreign = text.match(/[^\p{ASCII}]/gu)?.length ?? 0
      const share = (text.match(common)?.length ?? 0) / Math.max(1, foreign)
      return share > found.share ? { text, share } : found
    },
    { text: null, share: COMMON_ENOUGH },
  )
  return best.text ?? western
}

/** 파일 이름에 쓰는 줄임말. 정식 코드는 목록에서 찾는다. */
const NICKNAMES: Readonly<Record<string, string>> = {
  kr: 'ko',
  kor: 'ko',
  jp: 'ja',
  jpn: 'ja',
  eng: 'en',
  us: 'en',
  cn: 'zh-Hans',
  chs: 'zh-Hans',
  sc: 'zh-Hans',
  cht: 'zh-Hant',
  tc: 'zh-Hant',
  tw: 'zh-Hant',
  chi: 'zh-Hans',
  zho: 'zh-Hans',
  spa: 'es',
  fre: 'fr',
  fra: 'fr',
  ger: 'de',
  deu: 'de',
  por: 'pt',
  ptbr: 'pt-BR',
  br: 'pt-BR',
  ind: 'id',
  vie: 'vi',
  tha: 'th',
  hin: 'hi',
  ara: 'ar',
  rus: 'ru',
  tur: 'tr',
  ita: 'it',
}

const CODES = SUBTITLE_LANGUAGES.map((language) => language.code)
/** 문장에 이 글자가 있으면 다른 말일 수 없다. 순서대로 본다. */
const SCRIPTS: readonly (readonly [code: string, letters: RegExp])[] = [
  ['ja', /[\u3041-\u3093\u30a1-\u30f6]/gu],
  ['ko', /[가-힣]/gu],
  ['th', /\p{Script=Thai}/gu],
  ['zh-Hant', /[這們說嗎麼來對個還為]/gu],
  ['zh-Hans', /\p{Script=Han}/gu],
]

function fromName(fileName: string): string | null {
  const words = fileName
    .replace(/\.[^.]+$/u, '')
    .split(/[.\s_()[\]]+/u)
    .filter((word) => word !== '')
  const last = words[words.length - 1]?.toLowerCase() ?? ''
  const nickname = NICKNAMES[last.replace('-', '')]
  if (nickname !== undefined) return nickname
  const english = new Intl.DisplayNames(['en'], { type: 'language' })
  const named = SUBTITLE_LANGUAGES.find(
    (language) =>
      language.label === last ||
      language.native.toLowerCase() === last ||
      english.of(language.code)?.toLowerCase() === last,
  )
  if (named !== undefined) return named.code
  return /^[a-z]{2,3}(?:-[a-z0-9]{2,4})?$/u.test(last) && words.length > 1
    ? matchLanguage(last, CODES)
    : null
}

/** 파일 이름, 그다음 글자로 언어를 짐작한다. 알 수 없으면 사람이 고른다. */
export function guessLanguage(fileName: string, text: string): string | null {
  const named = fromName(fileName)
  if (named !== null) return named
  const letters = text.match(/\p{L}/gu)?.length ?? 0
  return (
    SCRIPTS.find(
      ([, script]) =>
        (text.match(script)?.length ?? 0) / Math.max(1, letters) > 0.02,
    )?.[0] ?? null
  )
}

export interface ReadSubtitle extends ImportedSubtitle {
  readonly language: string | null
}

/** 읽을 수 없으면 까닭을 글로 돌려준다. */
export async function readSubtitleFile(
  file: File,
  durationMs: number,
): Promise<ReadSubtitle | string> {
  if (file.size > LIMITS.SUBTITLE_FILE_MAX_BYTES)
    return '자막 파일치고 너무 큽니다. 영상이나 압축 파일은 아닌지 확인해 주세요.'
  const cues = parseSubtitleFile(decodeSubtitle(await file.arrayBuffer()))
  if (cues.length === 0)
    return '자막을 찾지 못했습니다. SRT나 VTT 파일로 저장해 올려 주세요.'
  const fitted = fitSubtitle(cues, durationMs)
  if (fitted.cues.length === 0)
    return '문장이 모두 영상보다 뒤에 있습니다. 다른 영상의 자막인지 확인해 주세요.'
  if (fitted.cues.length > LIMITS.SUBTITLE_CUES_MAX)
    return `문장이 너무 많습니다. ${LIMITS.SUBTITLE_CUES_MAX.toLocaleString('ko')}문장까지 올릴 수 있습니다.`
  return {
    ...fitted,
    language: guessLanguage(file.name, cues.map((cue) => cue.text).join('\n')),
  }
}

/** 어느 편집 프로그램에서나 열리는 SRT 로 내려받는다. */
export function downloadText(fileName: string, text: string): void {
  // 옛 윈도우 프로그램은 표시가 없으면 한글을 깨뜨린다.
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', text], { type: 'application/x-subrip' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = fileName.replace(/[\\/:*?"<>|]/gu, ' ')
  link.click()
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 10_000)
}
