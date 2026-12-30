import type { AppError } from '@aidream/core'
import sharp from 'sharp'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RouteSession } from '@/src/auth/types'

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  update: vi.fn(),
  put: vi.fn(),
}))
vi.mock('@aidream/db', () => ({
  findEpisodeForTransition: mocks.find,
  updateEpisode: mocks.update,
}))
vi.mock('@aidream/storage', async () => ({
  ...(await vi.importActual<typeof import('@aidream/storage')>(
    '@aidream/storage',
  )),
  putObject: mocks.put,
}))

const { changeEpisodeCover } = await import('./change-episode-cover')

const session = (userId: string): RouteSession =>
  ({
    userId,
    user: { role: 'CREATOR', status: 'ACTIVE', emailVerified: true },
  }) as unknown as RouteSession

async function picture(format: 'jpeg' | 'png' | 'webp'): Promise<string> {
  const image = await sharp({
    create: { width: 320, height: 180, channels: 3, background: '#a33' },
  })
    .toFormat(format)
    .toBuffer()
  return `data:image/${format};base64,${image.toString('base64')}`
}

const codeOf = (promise: Promise<unknown>): Promise<string> =>
  promise.then(
    () => 'ok',
    (error: unknown) => (error as AppError).code,
  )

describe('changeEpisodeCover', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.find.mockResolvedValue({
      ownerId: 'owner',
      episode: { id: 'ep_1', assetId: 'ast_1' },
    })
  })

  it.each(['jpeg', 'png', 'webp'] as const)(
    '%s 그림을 다시 인코딩해 새 키로 저장한다',
    async (format) => {
      await changeEpisodeCover('ep_1', session('owner'), await picture(format))
      const saved = mocks.put.mock.calls[0]?.[0] as {
        key: string
        body: Buffer
      }
      expect(saved.key).toMatch(/ast_1\/cover-.+\.webp$/u)
      expect((await sharp(saved.body).metadata()).format).toBe('webp')
      expect(mocks.update).toHaveBeenCalledWith('ep_1', { thumbKey: saved.key })
    },
  )

  it('남의 회차, 없는 회차, 영상 없는 회차, 그림이 아닌 것은 거부한다', async () => {
    const image = await picture('jpeg')
    expect(
      await codeOf(changeEpisodeCover('ep_1', session('other'), image)),
    ).toBe('E_PERM_NOT_OWNER')
    expect(
      await codeOf(
        changeEpisodeCover(
          'ep_1',
          session('owner'),
          'data:image/jpeg;base64,AAAA',
        ),
      ),
    ).toBe('E_VALIDATION')
    mocks.find.mockResolvedValueOnce({
      ownerId: 'owner',
      episode: { id: 'ep_1', assetId: null },
    })
    expect(
      await codeOf(changeEpisodeCover('ep_1', session('owner'), image)),
    ).toBe('E_ASSET_NOT_FOUND')
    mocks.find.mockResolvedValueOnce(null)
    expect(
      await codeOf(changeEpisodeCover('ep_1', session('owner'), image)),
    ).toBe('E_EPISODE_NOT_FOUND')
    expect(mocks.put).not.toHaveBeenCalled()
  })
})
