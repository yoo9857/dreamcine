import { describe, expect, it } from 'vitest'

import { ReleaseVideoSchema } from './release.schema.js'

const base = {
  assetId: 'ast_1',
  target: { kind: 'SINGLE', workType: 'FILM' },
  title: '붉은 용의 밤',
  aiDisclosure: '사용 도구: Kling',
  ageRating: 'ALL',
  visibility: 'PUBLIC',
}

describe('ReleaseVideoSchema', () => {
  it('영상 하나를 공개하는 데 필요한 것은 제목과 AI 표기뿐이다', () => {
    expect(ReleaseVideoSchema.safeParse(base).success).toBe(true)
  })

  it.each([
    ['제목이 비었다', { title: ' ' }],
    ['AI 표기가 비었다', { aiDisclosure: '' }],
    ['새 시리즈 이름이 없다', { target: { kind: 'NEW_SERIES', title: ' ' } }],
    ['시리즈를 고르지 않았다', { target: { kind: 'SERIES', seriesId: '' } }],
    ['모르는 공개 범위다', { visibility: 'UNLISTED' }],
    ['모르는 언어다', { subtitle: { sourceLanguage: 'ko' } }],
  ])('%s → 거절', (_, patch) => {
    expect(ReleaseVideoSchema.safeParse({ ...base, ...patch }).success).toBe(
      false,
    )
  })
})
