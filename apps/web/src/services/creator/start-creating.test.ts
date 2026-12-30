import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RouteSession } from '@/src/auth/types'

const mocks = vi.hoisted(() => ({ startCreatingAsMember: vi.fn() }))
vi.mock('@aidream/db', () => mocks)

const { startCreating } = await import('./start-creating')

function session(role: string, emailVerified = true): RouteSession {
  return {
    userId: 'usr_1',
    user: { role, emailVerified },
  } as unknown as RouteSession
}

beforeEach(() => {
  mocks.startCreatingAsMember.mockReset().mockResolvedValue('CREATOR')
})

describe('startCreating', () => {
  it('인증을 마친 시청자는 첫 업로드에서 크리에이터가 된다', async () => {
    await expect(startCreating(session('VIEWER'))).resolves.toBe('CREATOR')
  })

  it('관리자가 내린 계정이면 저장소가 돌려준 역할을 그대로 쓴다', async () => {
    mocks.startCreatingAsMember.mockResolvedValue('VIEWER')
    await expect(startCreating(session('VIEWER'))).resolves.toBe('VIEWER')
  })

  it.each([
    ['CREATOR', true],
    ['ADMIN', true],
    ['VIEWER', false],
  ])('%s(인증 %s)는 역할을 바꾸지 않는다', async (role, verified) => {
    await expect(startCreating(session(role, verified))).resolves.toBe(role)
    expect(mocks.startCreatingAsMember).not.toHaveBeenCalled()
  })
})
