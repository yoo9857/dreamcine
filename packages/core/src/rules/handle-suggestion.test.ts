import { describe, expect, it } from 'vitest'

import { HandleSchema } from '../schemas/auth.schema.js'
import { suggestHandle } from './handle-suggestion.js'

describe('suggestHandle', () => {
  it.each([
    ['오한빈', 'ohhanbin'],
    ['김지원', 'kimjiwon'],
    ['박 감독', 'park_gamdok'],
    ['별빛', 'byeolbit'],
    ['오한빈 스튜디오', 'ohhanbin_seutyudio'],
    ['Jane Doe', 'jane_doe'],
    ['Café Noir 7', 'cafe_noir_7'],
    ['AI하는 오쌤', 'aihaneun_ossaem'],
  ])('%s → %s', (name, handle) => {
    expect(suggestHandle(name)).toBe(handle)
    expect(HandleSchema.safeParse(handle).success).toBe(true)
  })

  it('옮길 글자가 없으면 빈 문자열이다', () => {
    expect(suggestHandle('山田 花子')).toBe('')
    expect(suggestHandle('🎬🎬')).toBe('')
    expect(suggestHandle('  ')).toBe('')
  })

  it('20자를 넘으면 낱말 단위로 자른다', () => {
    expect(suggestHandle('Midnight Cinema Collective')).toBe('midnight_cinema')
    expect(suggestHandle('a'.repeat(40))).toHaveLength(20)
  })

  it('한글 전 음절이 아이디에 쓸 수 있는 글자로만 바뀐다', () => {
    for (let code = 0xac00; code <= 0xd7a3; code += 1) {
      expect(suggestHandle(String.fromCharCode(code))).toMatch(/^[a-z]+$/u)
    }
  })
})
