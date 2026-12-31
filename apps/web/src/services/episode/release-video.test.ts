import { AppError, type ReleaseVideoInput } from '@aidream/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RouteSession } from '@/src/auth/types'

const mocks = vi.hoisted(() => ({
  findAssetById: vi.fn(),
  findAssetOwnership: vi.fn(),
  findEpisodeForTransition: vi.fn(),
  latestSeasonNumber: vi.fn(),
  nextEpisodeNumber: vi.fn(),
  softDeleteSeriesCascade: vi.fn(),
  createSeries: vi.fn(),
  createEpisode: vi.fn(),
  publishEpisode: vi.fn(),
  saveEpisodeCover: vi.fn(),
  uploadSeriesPoster: vi.fn(),
  warn: vi.fn(),
}))

vi.mock('@aidream/db', () => ({
  findAssetById: mocks.findAssetById,
  findAssetOwnership: mocks.findAssetOwnership,
  findEpisodeForTransition: mocks.findEpisodeForTransition,
  latestSeasonNumber: mocks.latestSeasonNumber,
  nextEpisodeNumber: mocks.nextEpisodeNumber,
  softDeleteSeriesCascade: mocks.softDeleteSeriesCascade,
}))
vi.mock('@/src/lib/logger', () => ({
  getLogger: () => ({ warn: mocks.warn }),
}))
vi.mock('@/src/services/series/create-series', () => ({
  createSeries: mocks.createSeries,
}))
vi.mock('@/src/services/series/upload-series-poster', () => ({
  uploadSeriesPoster: mocks.uploadSeriesPoster,
}))
vi.mock('./create-episode', () => ({ createEpisode: mocks.createEpisode }))
vi.mock('./publish-episode', () => ({ publishEpisode: mocks.publishEpisode }))
vi.mock('./save-episode-cover', () => ({
  saveEpisodeCover: mocks.saveEpisodeCover,
}))

const { releaseVideo } = await import('./release-video')

const NOW = new Date('2026-12-30T12:00:00.000Z')
const session = { userId: 'usr_1' } as RouteSession
const input: ReleaseVideoInput = {
  assetId: 'ast_1',
  target: { kind: 'SINGLE', workType: 'FILM' },
  title: '붉은 용의 밤',
  aiDisclosure: '사용 도구: Kling',
  ageRating: 'ALL',
  visibility: 'PUBLIC',
}

function own(status: string, episodeId: string | null = null): void {
  mocks.findAssetOwnership.mockResolvedValue({
    ownerId: 'usr_1',
    episodeId,
    asset: { status },
  })
  mocks.findAssetById.mockResolvedValue({ status })
}

beforeEach(() => {
  vi.resetAllMocks()
  own('READY')
  mocks.latestSeasonNumber.mockResolvedValue(1)
  mocks.nextEpisodeNumber.mockResolvedValue(1)
  mocks.saveEpisodeCover.mockResolvedValue(Buffer.from('cover'))
  mocks.createSeries.mockResolvedValue({ id: 'ser_1' })
  mocks.createEpisode.mockImplementation(
    (_: unknown, episode: { number: number }) =>
      Promise.resolve({ id: 'ep_1', number: episode.number }),
  )
  mocks.publishEpisode.mockImplementation(
    ({ request }: { request: { action: string } }) =>
      Promise.resolve({
        status: request.action === 'PUBLISH' ? 'PUBLISHED' : 'SCHEDULED',
      }),
  )
})

describe('releaseVideo', () => {
  it('변환이 끝난 영상은 바로 공개한다', async () => {
    await expect(releaseVideo(session, input, NOW)).resolves.toEqual({
      episodeId: 'ep_1',
      seriesId: 'ser_1',
      number: 1,
      status: 'PUBLISHED',
    })
  })

  it('변환 중이면 기다리게 하지 않고 예약으로 넘긴다', async () => {
    own('TRANSCODING')
    const result = await releaseVideo(session, input, NOW)
    expect(result.status).toBe('SCHEDULED')
    expect(mocks.publishEpisode).toHaveBeenCalledWith(
      expect.objectContaining({
        request: {
          action: 'SCHEDULE',
          publishAt: '2026-12-30T12:00:01.000Z',
        },
      }),
    )
  })

  it('비공개로 저장하면 공개 전이를 부르지 않는다', async () => {
    const result = await releaseVideo(
      session,
      { ...input, visibility: 'PRIVATE' },
      NOW,
    )
    expect(result.status).toBe('DRAFT')
    expect(mocks.publishEpisode).not.toHaveBeenCalled()
  })

  it('같은 영상을 다시 보내면 작품을 또 만들지 않는다', async () => {
    own('READY', 'ep_9')
    mocks.findEpisodeForTransition.mockResolvedValue({
      episode: {
        id: 'ep_9',
        number: 3,
        seriesId: 'ser_9',
        status: 'PUBLISHED',
      },
    })
    await expect(releaseVideo(session, input, NOW)).resolves.toMatchObject({
      episodeId: 'ep_9',
      status: 'PUBLISHED',
    })
    expect(mocks.createSeries).not.toHaveBeenCalled()
    expect(mocks.createEpisode).not.toHaveBeenCalled()
  })

  it('있던 시리즈에는 다음 번호로 붙인다', async () => {
    mocks.nextEpisodeNumber.mockResolvedValue(4)
    await expect(
      releaseVideo(
        session,
        { ...input, target: { kind: 'SERIES', seriesId: 'ser_7' } },
        NOW,
      ),
    ).resolves.toMatchObject({ seriesId: 'ser_7', number: 4 })
    expect(mocks.createSeries).not.toHaveBeenCalled()
  })

  it('번호가 겹치면 한 번 더 세어 붙인다', async () => {
    mocks.nextEpisodeNumber.mockResolvedValueOnce(2).mockResolvedValueOnce(3)
    mocks.createEpisode.mockRejectedValueOnce(
      new AppError('E_EPISODE_NUMBER_DUPLICATE'),
    )
    await expect(releaseVideo(session, input, NOW)).resolves.toMatchObject({
      number: 3,
    })
  })

  it('회차를 못 만들면 방금 만든 빈 작품을 치운다', async () => {
    mocks.createEpisode.mockRejectedValue(new AppError('E_VALIDATION'))
    await expect(releaseVideo(session, input, NOW)).rejects.toMatchObject({
      code: 'E_VALIDATION',
    })
    expect(mocks.softDeleteSeriesCascade).toHaveBeenCalledWith('ser_1')
  })

  it('회차를 못 만들어도 원래 있던 시리즈는 건드리지 않는다', async () => {
    mocks.createEpisode.mockRejectedValue(new AppError('E_VALIDATION'))
    await expect(
      releaseVideo(
        session,
        { ...input, target: { kind: 'SERIES', seriesId: 'ser_7' } },
        NOW,
      ),
    ).rejects.toMatchObject({ code: 'E_VALIDATION' })
    expect(mocks.softDeleteSeriesCascade).not.toHaveBeenCalled()
  })

  it('새 작품이면 대표 장면을 작품 표지로도 쓴다', async () => {
    const cover = 'data:image/jpeg;base64,AA=='
    await releaseVideo(session, { ...input, cover }, NOW)
    expect(mocks.uploadSeriesPoster).toHaveBeenCalledWith(
      'ser_1',
      session,
      'data:image/webp;base64,Y292ZXI=',
    )
    mocks.uploadSeriesPoster.mockClear()
    await releaseVideo(
      session,
      { ...input, cover, target: { kind: 'SERIES', seriesId: 'ser_7' } },
      NOW,
    )
    expect(mocks.uploadSeriesPoster).not.toHaveBeenCalled()
  })

  it('한 편짜리는 내용을 작품 소개로도 쓴다', async () => {
    await releaseVideo(session, { ...input, description: '용 이야기' }, NOW)
    expect(mocks.createSeries).toHaveBeenCalledWith(
      session,
      expect.objectContaining({ workType: 'FILM', synopsis: '용 이야기' }),
    )
  })

  it('영상에서 말하는 언어를 골랐으면 회차에 함께 넘긴다', async () => {
    const subtitle = { sourceLanguage: 'ja' } as const
    await releaseVideo(session, { ...input, subtitle }, NOW)
    expect(mocks.createEpisode).toHaveBeenCalledWith(
      session,
      expect.objectContaining({ subtitle }),
    )
    mocks.createEpisode.mockClear()
    await releaseVideo(session, input, NOW)
    expect(mocks.createEpisode.mock.calls[0]?.[1]).not.toHaveProperty(
      'subtitle',
    )
  })

  it('시즌 2까지 간 시리즈에는 시즌 2의 다음 화로 붙인다', async () => {
    mocks.latestSeasonNumber.mockResolvedValue(2)
    await releaseVideo(
      session,
      { ...input, target: { kind: 'SERIES', seriesId: 'ser_7' } },
      NOW,
    )
    expect(mocks.nextEpisodeNumber).toHaveBeenCalledWith('ser_7', 2)
    expect(mocks.createEpisode).toHaveBeenCalledWith(
      session,
      expect.objectContaining({ seasonNumber: 2 }),
    )
  })

  it('대표 장면 저장이 실패해도 공개는 된다', async () => {
    mocks.saveEpisodeCover.mockRejectedValue(new Error('storage down'))
    await expect(
      releaseVideo(
        session,
        { ...input, cover: 'data:image/jpeg;base64,AA==' },
        NOW,
      ),
    ).resolves.toMatchObject({ status: 'PUBLISHED' })
    expect(mocks.warn).toHaveBeenCalledOnce()
  })

  it('남의 영상과 변환에 실패한 영상은 거절한다', async () => {
    mocks.findAssetOwnership.mockResolvedValueOnce({
      ownerId: 'usr_2',
      episodeId: null,
      asset: { status: 'READY' },
    })
    await expect(releaseVideo(session, input, NOW)).rejects.toMatchObject({
      code: 'E_ASSET_NOT_FOUND',
    })
    own('FAILED')
    await expect(releaseVideo(session, input, NOW)).rejects.toMatchObject({
      code: 'E_MEDIA_TRANSCODE_FAILED',
    })
    expect(mocks.createSeries).not.toHaveBeenCalled()
  })
})
