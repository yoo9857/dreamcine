import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@aidream/core'

const mocks = vi.hoisted(() => ({
  enqueue: vi.fn(),
  deletePrefix: vi.fn(),
  logError: vi.fn(),
}))

vi.mock('@/src/lib/enqueue', () => ({ enqueue: mocks.enqueue }))
vi.mock('@/src/lib/logger', () => ({
  getLogger: () => ({ error: mocks.logError }),
}))
vi.mock('@aidream/storage', () => ({
  BUCKET: { HLS: 'hls' },
  hlsPrefix: (assetId: string) => `hls/${assetId}/`,
  deletePrefix: mocks.deletePrefix,
}))

const { removeEpisodeMedia } = await import('./remove-episode-media')

beforeEach(() => {
  mocks.enqueue.mockReset().mockResolvedValue(undefined)
  mocks.deletePrefix.mockReset().mockResolvedValue({ deleted: 3, failed: [] })
  mocks.logError.mockReset()
})

describe('removeEpisodeMedia', () => {
  it('평소에는 워커에 맡긴다', async () => {
    await removeEpisodeMedia('asset_1')

    expect(mocks.enqueue).toHaveBeenCalledWith(
      'episode.mediaDelete',
      { assetId: 'asset_1' },
      { jobId: 'episode-media-delete-asset_1', attempts: 3 },
    )
    expect(mocks.deletePrefix).not.toHaveBeenCalled()
  })

  it('큐에 맡기지 못하면 파일을 바로 지운다', async () => {
    mocks.enqueue.mockRejectedValue(new AppError('E_QUEUE_UNAVAILABLE'))

    await removeEpisodeMedia('asset_1')

    expect(mocks.deletePrefix).toHaveBeenCalledWith('hls', 'hls/asset_1/')
  })

  it('남은 파일이 있으면 기록한다', async () => {
    mocks.enqueue.mockRejectedValue(new AppError('E_QUEUE_UNAVAILABLE'))
    mocks.deletePrefix.mockResolvedValue({ deleted: 2, failed: ['a.ts'] })

    await removeEpisodeMedia('asset_1')

    expect(mocks.logError).toHaveBeenLastCalledWith(
      { assetId: 'asset_1', failedCount: 1 },
      'episode media partly left in storage',
    )
  })

  it('저장소까지 실패해도 이미 끝난 삭제를 실패로 만들지 않는다', async () => {
    mocks.enqueue.mockRejectedValue(new AppError('E_QUEUE_UNAVAILABLE'))
    mocks.deletePrefix.mockRejectedValue(new AppError('E_STORAGE_UNAVAILABLE'))

    await expect(removeEpisodeMedia('asset_1')).resolves.toBeUndefined()
    expect(mocks.logError).toHaveBeenCalledTimes(2)
  })
})
