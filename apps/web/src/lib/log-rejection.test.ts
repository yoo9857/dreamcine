import { AppError } from '@aidream/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const warn = vi.hoisted(() => vi.fn())
vi.mock('./logger', () => ({ getLogger: () => ({ warn }) }))

import { logRejection } from './log-rejection'

beforeEach(() => {
  warn.mockClear()
})

describe('logRejection', () => {
  it('writes down why, and still rejects', async () => {
    const error = new AppError('E_VALIDATION', { reason: 'store-other-app' })
    await expect(
      logRejection('rejected', () => Promise.reject(error)),
    ).rejects.toBe(error)
    expect(warn).toHaveBeenCalledWith({ reason: 'store-other-app' }, 'rejected')
  })

  it('stays quiet for results and for other failures', async () => {
    await expect(
      logRejection('rejected', () => Promise.resolve(1)),
    ).resolves.toBe(1)
    await expect(
      logRejection('rejected', () => Promise.reject(new Error('db'))),
    ).rejects.toThrow('db')
    expect(warn).not.toHaveBeenCalled()
  })
})
