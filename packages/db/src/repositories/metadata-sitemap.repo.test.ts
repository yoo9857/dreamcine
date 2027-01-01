import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const queries = vi.hoisted(() => ({
  series: vi.fn(),
  episode: vi.fn(),
  tag: vi.fn(),
}))
vi.mock('../client.js', () => ({
  db: {
    series: { findMany: queries.series },
    episode: { findMany: queries.episode },
    tag: { findMany: queries.tag },
  },
}))

import {
  listRssEpisodes,
  listSitemapEpisodes,
  listSitemapSeries,
  listSitemapTags,
} from './metadata.repo.js'
import { listEpisodesBySeries } from './episode.repo.js'

const publishedBefore = new Date('2026-10-14T00:00:00Z')
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(publishedBefore)
  for (const query of Object.values(queries))
    query.mockReset().mockResolvedValue([])
})
afterEach(() => vi.useRealTimers())

describe('sitemap publication boundaries', () => {
  it('uses only public episodes already released when preparing series metadata', async () => {
    await listEpisodesBySeries({
      seriesId: 'series',
      status: ['PUBLISHED'],
      publicOnly: true,
      limit: 1,
    })
    expect(queries.episode).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          seriesId: 'series',
          deletedAt: null,
          visibility: 'PUBLIC',
          publishedAt: { lte: publishedBefore },
          status: { in: ['PUBLISHED'] },
        },
      }),
    )
  })
  it('requires an actually published public episode before listing a series', async () => {
    await listSitemapSeries(10)
    expect(queries.series).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deletedAt: null,
          visibility: 'PUBLIC',
          episodes: {
            some: {
              status: 'PUBLISHED',
              visibility: 'PUBLIC',
              deletedAt: null,
              publishedAt: { lte: publishedBefore },
            },
          },
        },
      }),
    )
  })
  it('excludes private episodes and private or deleted parent series', async () => {
    await listSitemapEpisodes(10)
    expect(queries.episode).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          deletedAt: null,
          publishedAt: { lte: publishedBefore },
          series: { deletedAt: null, visibility: 'PUBLIC' },
        },
      }),
    )
  })
  it('does not fabricate modification dates for tags', async () => {
    queries.tag.mockResolvedValue([{ name: 'AI 영화' }])
    expect(await listSitemapTags(10)).toEqual([
      { path: '/tags/AI%20%EC%98%81%ED%99%94' },
    ])
  })
  it('announces only released public works of active creators in the rss feed', async () => {
    await listRssEpisodes(50)
    expect(queries.episode).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          deletedAt: null,
          publishedAt: { lte: publishedBefore },
          series: {
            deletedAt: null,
            visibility: 'PUBLIC',
            owner: { deletedAt: null, status: 'ACTIVE' },
          },
        },
        take: 50,
      }),
    )
  })
  it('keeps the picture of an age-limited work out of the rss feed', async () => {
    const row = {
      id: 'one',
      title: 'title',
      description: null,
      thumbKey: null,
      ogImageKey: null,
      ageRating: 'A15',
      canonicalPath: null,
      publishedAt: publishedBefore,
      asset: { posterKey: 'thumbs/asset/poster.jpg' },
      series: { title: 'series', owner: { displayName: 'creator' } },
    }
    queries.episode.mockResolvedValue([row, { ...row, ageRating: 'A19' }])
    expect(await listRssEpisodes(50)).toEqual([
      {
        path: '/watch/one',
        title: 'title',
        description: null,
        seriesTitle: 'series',
        creatorName: 'creator',
        imageKey: 'thumbs/asset/poster.jpg',
        publishedAt: '2026-10-14T00:00:00.000Z',
      },
      expect.objectContaining({ imageKey: null }),
    ])
  })
})
