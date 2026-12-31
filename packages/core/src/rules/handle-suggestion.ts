/**
 * 이름에서 아이디(핸들) 후보를 만든다.
 *
 * 아이디는 가입 뒤에 바꿀 수 없는 공개 주소다. 이메일 앞부분을 쓰면 메일
 * 주소가 새어 나가므로, 어차피 공개되는 이름만 재료로 쓴다. 한글은 국어의
 * 로마자 표기법을 글자 단위로 따른다.
 */
const INITIALS = 'g kk n d tt r m b pp s ss - j jj ch k t p h'.split(' ')
const VOWELS =
  'a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' ')
const FINALS = '- k k k n n n t l k m l l l p l m p p t t ng t t k t p t'.split(
  ' ',
)

/** 표기법과 달리 굳어진 성씨. 세 글자 이름의 첫 글자와 '박 감독' 의 성에 쓴다. */
const SURNAMES: Readonly<Record<string, string>> = {
  강: 'kang',
  구: 'koo',
  권: 'kwon',
  김: 'kim',
  노: 'noh',
  문: 'moon',
  박: 'park',
  신: 'shin',
  안: 'ahn',
  오: 'oh',
  우: 'woo',
  유: 'yoo',
  윤: 'yoon',
  이: 'lee',
  임: 'lim',
  정: 'jung',
  조: 'cho',
  최: 'choi',
}

const HANGUL_START = 0xac00
const HANGUL_END = 0xd7a3
export const HANDLE_MAX_LEN = 20

function romanize(char: string): string {
  const code = char.charCodeAt(0)
  if (code < HANGUL_START || code > HANGUL_END) {
    return char
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]/gu, '')
  }
  const offset = code - HANGUL_START
  return [
    INITIALS[Math.floor(offset / 588)],
    VOWELS[Math.floor((offset % 588) / 28)],
    FINALS[offset % 28],
  ]
    .join('')
    .replaceAll('-', '')
}

function romanizeWord(word: string): string {
  const [first = '', ...rest] = word
  const surname = /^[가-힣](?:[가-힣]{2})?$/u.test(word)
    ? SURNAMES[first]
    : undefined
  return (surname ?? romanize(first)) + rest.map(romanize).join('')
}

/**
 * 옮길 수 있는 글자가 없으면 빈 문자열이다(한자·가나·이모지 이름). 길이
 * 하한과 중복은 서버의 `findFreeHandle` 이 숫자를 붙여 맞춘다.
 */
export function suggestHandle(name: string): string {
  const words = name
    .normalize('NFC')
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .map(romanizeWord)
    .filter((word) => word !== '')
  const full = words.join('_')
  if (full.length <= HANDLE_MAX_LEN) return full

  // 낱말 중간에서 끊기지 않게, 들어가는 낱말까지만 쓴다.
  const cut = full.slice(0, HANDLE_MAX_LEN + 1).lastIndexOf('_')
  return full.slice(0, cut >= 3 ? cut : HANDLE_MAX_LEN)
}
