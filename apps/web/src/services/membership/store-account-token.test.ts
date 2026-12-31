import { z } from 'zod'
import { describe, expect, it } from 'vitest'

import { storeAccountToken } from './store-account-token'

describe('storeAccountToken', () => {
  it('gives one member the same UUID every time, and nobody else', () => {
    const token = storeAccountToken('user_1')
    expect(z.string().uuid().parse(token)).toBe(token)
    expect(token).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab]/u)
    expect(storeAccountToken('user_1')).toBe(token)
    expect(storeAccountToken('user_2')).not.toBe(token)
  })
})
