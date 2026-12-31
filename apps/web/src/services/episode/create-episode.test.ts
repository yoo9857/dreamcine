import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RouteSession } from '@/src/auth/types'

const db = vi.hoisted(() => ({
  countEpisodesBySeries: vi.fn(),
  createEpisodeWithTags: vi.fn(),
  findAssetOwnership: vi.fn(),
  findSeriesById: vi.fn(),
  requestSubtitleJob: vi.fn(),
}))
const warn = vi.hoisted(() => vi.fn())

vi.mock('@aidream/db', () => db)
vi.mock('@/src/lib/logger', () => ({ getLogger: () => ({ warn }) }))

const { createEpisode } = await import('./create-episode')

const SESSION = {
  userId: 'usr_1',
  user: { role: 'CREATOR', status: 'ACTIVE', emailVerified: true },
} as RouteSession
const NOW = new Date('2026-12-31T00:00:00.000Z')
const INPUT = {
  seriesId: 'ser_1',
  number: 1,
  title: '밤',
  assetId: 'ast_1',
  ageRating: 'ALL',
  aiDisclosure: '사용 도구: Kling',
} as const

beforeEach(() => {
  vi.resetAllMocks()
  db.findSeriesById.mockResolvedValue({ id: 'ser_1', ownerId: 'usr_1' })
  db.countEpisodesBySeries.mockResolvedValue(0)
  db.findAssetOwnership.mockResolvedValue({
    ownerId: 'usr_1',
    episodeId: null,
    asset: { id: 'ast_1', status: 'TRANSCODING' },
  })
  db.createEpisodeWithTags.mockResolvedValue({
    id: 'ep_1',
    thumbKey: null,
    publishAt: null,
    publishedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
  })
})

describe('createEpisode 의 자막 요청', () => {
  it('영상이 아직 변환 중이어도 고른 언어로 맡겨 둔다', async () => {
    await createEpisode(SESSION, {
      ...INPUT,
      subtitle: { sourceLanguage: 'ja' },
    })
    expect(db.requestSubtitleJob).toHaveBeenCalledWith(
      expect.objectContaining({
        episodeId: 'ep_1',
        assetId: 'ast_1',
        sourceLanguage: 'ja',
        targetLanguage: 'ko',
      }),
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it('언어를 고르지 않았으면 맡기지 않는다', async () => {
    await createEpisode(SESSION, INPUT)
    expect(db.requestSubtitleJob).not.toHaveBeenCalled()
  })

  it('맡기지 못해도 회차는 만들어진다', async () => {
    db.requestSubtitleJob.mockRejectedValue(new Error('db down'))
    await expect(
      createEpisode(SESSION, {
        ...INPUT,
        subtitle: { sourceLanguage: 'en' },
      }),
    ).resolves.toMatchObject({ id: 'ep_1' })
    expect(warn).toHaveBeenCalledOnce()
  })
})
