import { describe, expect, it } from 'vitest'

import { LIMITS } from '../limits.js'
import { cueAt, cuesToVtt, normalizeCues, parseVtt } from './subtitle.js'
import { subtitleLanguageLabel } from './subtitle-language.js'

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

describe('subtitleLanguageLabel', () => {
  it('목록 밖의 언어는 코드를 보여준다', () => {
    expect(subtitleLanguageLabel('ja')).toBe('일본어')
    expect(subtitleLanguageLabel('sv')).toBe('SV')
  })
})
