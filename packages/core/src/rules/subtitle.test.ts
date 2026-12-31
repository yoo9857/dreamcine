import { describe, expect, it } from 'vitest'

import { LIMITS } from '../limits.js'
import { cueAt, cuesToVtt, normalizeCues, parseVtt } from './subtitle.js'
import { cuesToSrt, fitSubtitle, parseSubtitleFile } from './subtitle-file.js'
import {
  matchLanguage,
  sameLanguage,
  SUBTITLE_LANGUAGES,
  subtitleLanguageLabel,
  subtitleLanguageNative,
} from './subtitle-language.js'

const cue = (startMs: number, endMs: number, text = '문장') => ({
  startMs,
  endMs,
  text,
})

describe('normalizeCues', () => {
  it('시작 순으로 세우고 앞 자막이 뒤 자막을 덮지 않게 한다', () => {
    expect(
      normalizeCues([cue(3000, 5000, '나'), cue(1000, 4000, '가')], 10_000),
    ).toEqual([cue(1000, 3000, '가'), cue(3000, 5000, '나')])
  })

  it('영상보다 긴 자막은 길이에서 자르고 밖에 있는 자막은 버린다', () => {
    expect(
      normalizeCues([cue(9000, 12_000), cue(11_000, 12_000)], 10_000),
    ).toEqual([cue(9000, 10_000)])
  })

  it('빈 문장과 스치는 자막을 버린다', () => {
    expect(
      normalizeCues([cue(0, 1000, '  \n '), cue(2000, 2100)], 10_000),
    ).toEqual([])
  })

  it('옮기는 중인 자막은 빈 문장을 남기되 시청자에게는 보내지 않는다', () => {
    const cues = normalizeCues([cue(0, 1000, ' '), cue(2000, 3000)], 10_000, {
      keepBlank: true,
    })
    expect(cues.map((found) => found.text)).toEqual(['', '문장'])
    expect(parseVtt(cuesToVtt(cues))).toEqual([cue(2000, 3000)])
  })

  it('제어 문자를 지우고 줄바꿈은 남긴다', () => {
    expect(
      normalizeCues([cue(0, 1000, ' 첫 줄\u0007 \r\n\r\n 둘째 줄 ')], 10_000)[0]
        ?.text,
    ).toBe('첫 줄\n둘째 줄')
  })

  it('한 자막의 길이를 한도에서 자른다', () => {
    const long = '가'.repeat(LIMITS.SUBTITLE_CUE_MAX_LEN + 10)
    expect(normalizeCues([cue(0, 1000, long)], 10_000)[0]?.text).toHaveLength(
      LIMITS.SUBTITLE_CUE_MAX_LEN,
    )
  })
})

describe('WebVTT', () => {
  it('쓴 것을 그대로 다시 읽는다', () => {
    const cues = [
      cue(0, 1500, '첫 줄\n둘째 줄'),
      cue(3_661_007, 3_662_000, 'A < B && C --> D'),
    ]
    const vtt = cuesToVtt(cues)
    expect(vtt.startsWith('WEBVTT\n\n')).toBe(true)
    expect(vtt).toContain('01:01:01.007 --> 01:01:02.000')
    expect(parseVtt(vtt)).toEqual(cues)
  })

  it('태그가 문장에 실려 와도 글자로만 남는다', () => {
    const vtt = cuesToVtt([cue(0, 1000, '<img src=x onerror=alert(1)>')])
    expect(vtt).not.toContain('<img')
  })

  it('메모와 시간 없는 블록을 건너뛰고 시(時)가 없는 표기를 읽는다', () => {
    expect(
      parseVtt(
        'WEBVTT\r\n\r\nNOTE 메모\r\n\r\n00:01.000 --> 00:02.500 line:80%\r\n<i>안녕</i>\r\n',
      ),
    ).toEqual([cue(1000, 2500, '안녕')])
  })

  it('망가진 파일에서도 던지지 않는다', () => {
    expect(parseVtt('')).toEqual([])
    expect(parseVtt('<html>404</html>')).toEqual([])
  })
})

describe('cueAt', () => {
  const cues = [cue(1000, 2000, '가'), cue(2000, 3000, '나'), cue(5000, 6000)]
  it.each([
    [999, null],
    [1000, '가'],
    [1999, '가'],
    [2000, '나'],
    [4000, null],
    [6000, null],
  ])('%i ms', (position, expected) => {
    expect(cueAt(cues, position)?.text ?? null).toBe(expected)
  })
})

describe('자막 언어', () => {
  it('목록 밖의 언어는 코드를 보여준다', () => {
    expect(subtitleLanguageLabel('ja')).toBe('일본어')
    expect(subtitleLanguageNative('ja')).toBe('日本語')
    expect(subtitleLanguageLabel('xx')).toBe('XX')
  })

  it('코드가 겹치지 않고 DB 의 칸에 들어간다', () => {
    const codes = SUBTITLE_LANGUAGES.map((language) => language.code)
    expect(new Set(codes).size).toBe(codes.length)
    expect(codes.every((code) => code.length <= 10)).toBe(true)
  })

  it.each([
    ['ja-JP', ['en', 'ja'], 'ja'],
    ['zh-TW', ['zh-Hans', 'zh-Hant'], 'zh-Hant'],
    ['zh-CN', ['zh-Hant', 'zh-Hans'], 'zh-Hans'],
    // 번체만 있으면 없는 것보다 낫다.
    ['zh-CN', ['zh-Hant'], 'zh-Hant'],
    ['pt-PT', ['pt-BR', 'pt'], 'pt'],
    ['es-MX', ['es'], 'es'],
    ['no', ['nb'], 'nb'],
    ['de', ['en', 'ja'], null],
  ])('%s 로 읽을 자막을 고른다', (wanted, available, expected) => {
    expect(matchLanguage(wanted, available)).toBe(expected)
  })

  it('지역과 글자가 달라도 같은 말로 본다', () => {
    expect(sameLanguage('zh', 'zh-Hant')).toBe(true)
    expect(sameLanguage('ko', 'en')).toBe(false)
  })
})

describe('자막 파일', () => {
  it('SRT 의 번호와 모양 태그를 걷어 내고 읽는다', () => {
    expect(
      parseSubtitleFile(
        '\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\n<i>안녕</i>\r\n{\\an8}잘 지냈어?\r\n\r\n2\r\n01:00:03,20 --> 01:00:04,000\r\n응\r\n',
      ),
    ).toEqual([
      cue(1000, 2500, '안녕\n잘 지냈어?'),
      cue(3_603_200, 3_604_000, '응'),
    ])
  })

  it('빈 줄이 빠졌거나 문장 안에 빈 줄이 있어도 나눈다', () => {
    expect(
      parseSubtitleFile(
        '1\n00:00:01,000 --> 00:00:02,000\n하나\n2\n00:00:02,000 --> 00:00:03,000\n둘\n\n둘째 줄\n\n3\n00:00:03,000 --> 00:00:04,000\n2026\n',
      ).map((found) => found.text),
    ).toEqual(['하나', '둘\n둘째 줄', '2026'])
  })

  it('WebVTT 의 이름, 메모, 화자 표시를 문장으로 읽지 않는다', () => {
    expect(
      parseSubtitleFile(
        'WEBVTT\n\nSTYLE\n::cue { color: red }\n\nintro\n00:01.000 --> 00:02.000 line:80%\n<v 지훈>A &amp; B\n\nNOTE 여기부터 2막\n\nsecond\n00:03.000 --> 00:04.000\nNOTE 라고 적힌 쪽지\n',
      ).map((found) => found.text),
    ).toEqual(['A & B', 'NOTE 라고 적힌 쪽지'])
  })

  it('자막이 아닌 파일에서는 아무것도 읽지 않는다', () => {
    expect(parseSubtitleFile('')).toEqual([])
    expect(parseSubtitleFile('{"cues": []}')).toEqual([])
  })

  it('동시에 말하는 문장은 합치고, 넣지 못한 문장을 센다', () => {
    const long = '가'.repeat(LIMITS.SUBTITLE_CUE_MAX_LEN + 1)
    const fitted = fitSubtitle(
      [
        cue(1000, 2000, '- 가자'),
        cue(1000, 2200, '- 응'),
        cue(3000, 4000, '스침'),
        cue(3100, 5000, long),
        cue(11_000, 12_000, '영상 밖'),
      ],
      10_000,
    )
    expect(fitted).toMatchObject({ outside: 1, squeezed: 1, shortened: 1 })
    expect(fitted.cues[0]).toEqual(cue(1000, 2200, '- 가자\n- 응'))
    expect(fitted.cues).toHaveLength(2)
  })

  it('내보낸 SRT 를 그대로 다시 읽고, 쓰지 않은 문장은 뺀다', () => {
    const cues = [cue(0, 1500, '첫 줄\n둘째 줄'), cue(3_661_007, 3_662_000)]
    expect(
      parseSubtitleFile(cuesToSrt([...cues, cue(5000, 6000, '')])),
    ).toEqual(cues)
  })
})
