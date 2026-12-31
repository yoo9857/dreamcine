import { describe, expect, it } from 'vitest'

import { safeNextPath } from './next-path'

describe('safeNextPath', () => {
  it('사이트 안쪽 경로는 그대로 돌려준다', () => {
    expect(safeNextPath('/upload')).toBe('/upload')
    expect(safeNextPath('/ads-plan?lang=ko&market=kr#join')).toBe(
      '/ads-plan?lang=ko&market=kr#join',
    )
  })

  it('다른 사이트로 나가는 값은 버린다', () => {
    for (const value of [
      '//evil.test',
      '/\\evil.test',
      '/\t/evil.test',
      'https://evil.test',
      'javascript:alert(1)',
      '',
      null,
      undefined,
    ]) {
      expect(safeNextPath(value)).toBeUndefined()
    }
  })
})
