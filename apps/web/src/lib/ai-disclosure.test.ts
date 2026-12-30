import { describe, expect, it } from 'vitest'

import {
  AI_TOOLS,
  formatDisclosure,
  readDisclosure,
  TOOL_NAME_MAX,
  TOOLS_MAX,
} from './ai-disclosure'

describe('readDisclosure', () => {
  it('목록에 없는 도구도 도구로 읽는다', () => {
    const value = formatDisclosure(['Kling', '새 도구'], '색 보정은 직접')
    expect(readDisclosure(value)).toEqual({
      tools: ['Kling', '새 도구'],
      details: '색 보정은 직접',
    })
  })

  it('같은 문구로 시작하는 자유 서술은 쪼개지 않는다', () => {
    const value =
      '사용 도구: 배경은 생성형 AI로 만들고 인물은 모두 직접 촬영했습니다\n후반은 수작업'
    expect(readDisclosure(value)).toEqual({ tools: [], details: value })
  })

  it('예전에 저장한 표기를 그대로 읽는다', () => {
    expect(readDisclosure('사용 도구: Runway, Kling\n배경만 사용')).toEqual({
      tools: ['Runway', 'Kling'],
      details: '배경만 사용',
    })
  })
})

it('도구를 가장 길게, 가장 많이 적어도 500자 안에 든다', () => {
  const tools = Array.from({ length: TOOLS_MAX }, () =>
    '가'.repeat(TOOL_NAME_MAX),
  )
  expect(formatDisclosure(tools, '').length).toBeLessThanOrEqual(500)
  expect(new Set(AI_TOOLS).size).toBe(AI_TOOLS.length)
})
