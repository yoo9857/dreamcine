import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { AppError } from '@aidream/core'
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)
const originalDatabaseUrl = process.env.DATABASE_URL

let container: StartedPostgreSqlContainer
let database: typeof import('../src/client.js').db
let repo: typeof import('../src/index.js')

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('aidream_t08')
    .withUsername('aidream_t08')
    .withPassword('aidream_t08_password')
    .start()
  process.env.DATABASE_URL = `postgresql://aidream_t08:aidream_t08_password@${container.getHost()}:${String(container.getMappedPort(5432))}/aidream_t08?schema=public`
  const executable =
    process.platform === 'win32' ? (process.env.ComSpec ?? 'cmd.exe') : 'pnpm'
  const prefix = process.platform === 'win32' ? ['/d', '/s', '/c', 'pnpm'] : []
  await execFileAsync(
    executable,
    [
      ...prefix,
      'exec',
      'prisma',
      'migrate',
      'deploy',
      '--schema',
      'prisma/schema.prisma',
    ],
    { cwd: process.cwd(), env: process.env, windowsHide: true },
  )
  database = (await import('../src/client.js')).db
  repo = await import('../src/index.js')
}, 150_000)

beforeEach(async () => {
  await database.$executeRaw`TRUNCATE TABLE "user" CASCADE`
})

afterAll(async () => {
  await database.$disconnect()
  await container.stop()
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = originalDatabaseUrl
})

async function fixture(suffix: string): Promise<{
  ownerId: string
  seriesId: string
  assetId: string
}> {
  const owner = await database.user.create({
    data: {
      handle: `creator_${suffix}`,
      email: `creator_${suffix}@example.com`,
      displayName: `Creator ${suffix}`,
      role: 'CREATOR',
    },
  })
  const upload = await database.uploadSession.create({
    data: {
      userId: owner.id,
      status: 'UPLOADED',
      fileName: 'episode.mp4',
      fileSize: 1024,
      mimeType: 'video/mp4',
      objectKey: `originals/${owner.id}/${suffix}.mp4`,
      partSize: 1024,
      totalParts: 1,
      expiresAt: new Date('2026-08-26T00:00:00.000Z'),
    },
  })
  const asset = await database.videoAsset.create({
    data: {
      uploadId: upload.id,
      status: 'READY',
      originalKey: upload.objectKey,
    },
  })
  const series = await database.series.create({
    data: {
      ownerId: owner.id,
      slug: `series-${suffix}`,
      title: `Series ${suffix}`,
    },
  })
  return { ownerId: owner.id, seriesId: series.id, assetId: asset.id }
}

function expectCode(error: unknown, code: AppError['code']): void {
  expect(error).toBeInstanceOf(AppError)
  if (!(error instanceof AppError)) throw error
  expect(error.code).toBe(code)
}

describe('T08 series/episode repositories', () => {
  it('counts only public playable works in the creator directory and respects Seoul month boundaries', async () => {
    const fixtureData = await fixture('directory')
    const monthStart = new Date('2026-09-30T15:00:00Z')
    const monthEnd = new Date('2026-10-31T15:00:00Z')
    for (const [index, visibility, status, assetStatus, publishedAt] of [
      [1, 'PUBLIC', 'PUBLISHED', 'READY', monthStart],
      [2, 'PUBLIC', 'PUBLISHED', 'READY', new Date('2026-09-30T14:59:59Z')],
      [3, 'PRIVATE', 'PUBLISHED', 'READY', monthStart],
      [4, 'UNLISTED', 'PUBLISHED', 'READY', monthStart],
      [5, 'PUBLIC', 'DRAFT', 'READY', monthStart],
      [6, 'PUBLIC', 'PUBLISHED', 'PENDING', monthStart],
    ] as const) {
      const series = await database.series.create({
        data: {
          ownerId: fixtureData.ownerId,
          slug: `directory-${String(index)}`,
          title: `Work ${String(index)}`,
        },
      })
      const asset = await database.videoAsset.create({
        data: {
          originalKey: `directory/${String(index)}.mp4`,
          status: assetStatus,
        },
      })
      await database.episode.create({
        data: {
          seriesId: series.id,
          assetId: asset.id,
          number: 1,
          title: 'Episode',
          visibility,
          status,
          publishedAt,
        },
      })
    }
    const options = { limit: 100, monthStart, monthEnd }
    const directory = await repo.listCreatorDirectory(options)
    expect(directory).toHaveLength(1)
    expect(directory[0]).toMatchObject({
      publicSeriesCount: 2,
      monthlySeriesCount: 1,
    })
    expect(directory[0]?.works).toHaveLength(2)
    await database.user.update({
      where: { id: fixtureData.ownerId },
      data: { profileVisibility: 'PRIVATE' },
    })
    expect(await repo.listCreatorDirectory(options)).toHaveLength(0)
    await database.user.update({
      where: { id: fixtureData.ownerId },
      data: { profileVisibility: 'PUBLIC', status: 'SUSPENDED' },
    })
    expect(await repo.listCreatorDirectory(options)).toHaveLength(0)
  })

  it('기본 시즌을 만들고 태그와 함께 DRAFT 에피소드를 생성한다', async () => {
    const data = await fixture('create')
    const episode = await repo.createEpisodeWithTags({
      seriesId: data.seriesId,
      seasonNumber: 1,
      number: 1,
      title: '첫 화',
      assetId: data.assetId,
      ageRating: 'ALL',
      aiDisclosure: 'AIDREAM',
      tags: ['ai-drama', '판타지'],
    })
    expect(episode.status).toBe('DRAFT')
    expect(typeof episode.seasonId).toBe('string')
    await expect(
      database.season.findUnique({
        where: { seriesId_number: { seriesId: data.seriesId, number: 1 } },
      }),
    ).resolves.not.toBeNull()
    expect(
      await database.episodeTag.count({ where: { episodeId: episode.id } }),
    ).toBe(2)
  })

  it('같은 시즌 화수와 자산 재사용을 정확한 코드로 거부한다', async () => {
    const data = await fixture('duplicate')
    const input = {
      seriesId: data.seriesId,
      seasonNumber: 1,
      number: 1,
      title: '첫 화',
      assetId: data.assetId,
      ageRating: 'ALL' as const,
      aiDisclosure: 'AIDREAM',
      tags: [] as string[],
    }
    await repo.createEpisodeWithTags(input)
    await repo
      .createEpisodeWithTags({ ...input, assetId: data.assetId, number: 1 })
      .catch((error: unknown) => {
        expectCode(error, 'E_EPISODE_NUMBER_DUPLICATE')
      })
    await repo
      .createEpisodeWithTags({ ...input, number: 2 })
      .catch((error: unknown) => {
        expectCode(error, 'E_DB_CONFLICT')
      })
  })

  it('기존 회차를 다른 시즌과 화수로 이동한다', async () => {
    const data = await fixture('move-episode')
    const episode = await repo.createEpisodeWithTags({
      seriesId: data.seriesId,
      seasonNumber: 1,
      number: 1,
      title: '이동할 회차',
      assetId: data.assetId,
      ageRating: 'ALL',
      aiDisclosure: 'AIDREAM',
      tags: [],
    })
    const moved = await repo.updateEpisodeWithTags(episode.id, {}, undefined, {
      seasonNumber: 2,
      number: 3,
    })
    expect(moved.number).toBe(3)
    await expect(
      database.season.findUnique({ where: { id: moved.seasonId ?? '' } }),
    ).resolves.toMatchObject({ number: 2 })
  })

  it('상태 전이와 공개 에피소드 수를 한 트랜잭션에서 맞춘다', async () => {
    const data = await fixture('transition')
    const episode = await repo.createEpisodeWithTags({
      seriesId: data.seriesId,
      seasonNumber: 1,
      number: 1,
      title: '공개 화',
      assetId: data.assetId,
      ageRating: 'ALL',
      aiDisclosure: 'AIDREAM',
      tags: [],
    })
    const publishedAt = new Date('2026-08-25T00:00:00.000Z')
    await repo.transitionEpisode(episode.id, 'PUBLISHED', {
      publishAt: null,
      publishedAt,
    })
    await expect(
      database.series.findUnique({ where: { id: data.seriesId } }),
    ).resolves.toMatchObject({ episodeCount: 1 })
    await repo.transitionEpisode(episode.id, 'HIDDEN', {
      publishAt: null,
      publishedAt,
    })
    await expect(
      database.series.findUnique({ where: { id: data.seriesId } }),
    ).resolves.toMatchObject({ episodeCount: 0 })
  })

  it('도래한 예약분만 정렬해 조회한다', async () => {
    const data = await fixture('scheduled')
    const episode = await repo.createEpisodeWithTags({
      seriesId: data.seriesId,
      seasonNumber: 1,
      number: 1,
      title: '예약 화',
      assetId: data.assetId,
      ageRating: 'ALL',
      aiDisclosure: 'AIDREAM',
      tags: [],
    })
    const due = new Date('2026-08-25T00:00:00.000Z')
    await database.episode.update({
      where: { id: episode.id },
      data: { status: 'SCHEDULED', publishAt: due },
    })
    await expect(repo.listScheduledEpisodesDue(due, 100)).resolves.toHaveLength(
      1,
    )
    await expect(
      repo.listScheduledEpisodesDue(new Date(due.getTime() - 1), 100),
    ).resolves.toHaveLength(0)
    // 변환이 끝날 때까지는 도래했어도 고르지 않는다.
    await database.videoAsset.update({
      where: { id: data.assetId },
      data: { status: 'TRANSCODING' },
    })
    await expect(repo.listScheduledEpisodesDue(due, 100)).resolves.toHaveLength(
      0,
    )
  })

  it('공개 목록과 상세에는 PUBLISHED 에피소드만 노출한다', async () => {
    const data = await fixture('public')
    const episode = await repo.createEpisodeWithTags({
      seriesId: data.seriesId,
      seasonNumber: 1,
      number: 1,
      title: '공개 화',
      assetId: data.assetId,
      ageRating: 'ALL',
      aiDisclosure: 'AIDREAM',
      tags: [],
    })
    await repo.transitionEpisode(episode.id, 'PUBLISHED', {
      publishAt: null,
      publishedAt: new Date(),
    })
    await expect(repo.listPublicSeries({ limit: 20 })).resolves.toMatchObject({
      items: [{ id: data.seriesId }],
    })
    await expect(
      repo.findPublicSeriesDetail(data.seriesId),
    ).resolves.toMatchObject({ episodes: [{ id: episode.id }] })
  })

  it('스튜디오 목록에 최근 회차 네 개와 상태별 수를 준다', async () => {
    const data = await fixture('studio')
    const seasons = await Promise.all(
      [1, 2].map((number) =>
        database.season.create({ data: { seriesId: data.seriesId, number } }),
      ),
    )
    const add = (
      season: number,
      number: number,
      status: 'PUBLISHED' | 'DRAFT',
      extra: { assetId?: string; deletedAt?: Date; viewCount?: bigint } = {},
    ): Promise<unknown> =>
      database.episode.create({
        data: {
          seriesId: data.seriesId,
          seasonId: seasons[season - 1]?.id ?? null,
          number,
          title: `S${String(season)}E${String(number)}`,
          status,
          ...extra,
        },
      })
    await add(1, 1, 'PUBLISHED', { viewCount: 7n })
    await add(1, 2, 'PUBLISHED')
    await add(1, 3, 'PUBLISHED', { viewCount: 5n })
    await add(2, 1, 'PUBLISHED')
    await add(2, 2, 'DRAFT', { assetId: data.assetId })
    await add(2, 3, 'DRAFT', { deletedAt: new Date() })
    await database.series.create({
      data: {
        ownerId: data.ownerId,
        slug: 'gone',
        title: 'gone',
        deletedAt: new Date(),
      },
    })

    const works = await repo.listStudioWorkRecords(data.ownerId)
    expect(works).toHaveLength(1)
    expect(works[0]?.counts).toEqual({ PUBLISHED: 4, DRAFT: 1 })
    expect(works[0]?.recent.map((episode) => episode.title)).toEqual([
      'S1E2',
      'S1E3',
      'S2E1',
      'S2E2',
    ])
    expect(works[0]?.recent.map((episode) => episode.assetStatus)).toEqual([
      null,
      null,
      null,
      'READY',
    ])
    await expect(repo.getStudioTotals(data.ownerId)).resolves.toEqual({
      views: '12',
      followers: 0,
      likes: 0,
      comments: 0,
    })

    // 올리기 화면이 "다음 화" 를 셀 때 쓰는 것과 같은 회차를 가리켜야 한다.
    await expect(repo.listSeriesPlaces(data.ownerId)).resolves.toMatchObject([
      { id: data.seriesId, season: 2, recent: [{ number: 1 }, { number: 2 }] },
    ])
    await expect(repo.latestSeasonNumber(data.seriesId)).resolves.toBe(2)
    await expect(repo.nextEpisodeNumber(data.seriesId, 2)).resolves.toBe(3)
  })

  it('시리즈를 소프트 삭제하고 연결 자산 id를 반환한다', async () => {
    const data = await fixture('delete')
    await repo.createEpisodeWithTags({
      seriesId: data.seriesId,
      seasonNumber: 1,
      number: 1,
      title: '삭제 화',
      assetId: data.assetId,
      ageRating: 'ALL',
      aiDisclosure: 'AIDREAM',
      tags: [],
    })
    await expect(
      repo.softDeleteSeriesCascade(data.seriesId),
    ).resolves.toMatchObject({ assetIds: [data.assetId] })
    expect(
      await database.episode.count({
        where: { seriesId: data.seriesId, deletedAt: { not: null } },
      }),
    ).toBe(1)
    await expect(repo.findSeriesById(data.seriesId)).resolves.toBeNull()
  })

  it('자산의 소유자와 연결 에피소드를 함께 읽는다', async () => {
    const data = await fixture('asset')
    await expect(repo.findAssetOwnership(data.assetId)).resolves.toMatchObject({
      ownerId: data.ownerId,
      episodeId: null,
    })
  })

  it('reports each series video ratio from its first published episode', async () => {
    const vertical = await fixture('ratio_v')
    const landscape = await fixture('ratio_h')
    const empty = await fixture('ratio_none')
    await database.videoAsset.update({
      where: { id: vertical.assetId },
      data: { width: 1080, height: 1920 },
    })
    await database.videoAsset.update({
      where: { id: landscape.assetId },
      data: { width: 1920, height: 1080 },
    })
    for (const item of [vertical, landscape]) {
      await database.episode.create({
        data: {
          seriesId: item.seriesId,
          assetId: item.assetId,
          number: 1,
          title: 'Episode',
          status: 'PUBLISHED',
          publishedAt: new Date(),
        },
      })
    }

    const ratios = await repo.findSeriesAspectRatios([
      vertical.seriesId,
      landscape.seriesId,
      empty.seriesId,
    ])

    expect(ratios.get(vertical.seriesId)).toBeCloseTo(0.5625)
    expect(ratios.get(landscape.seriesId)).toBeCloseTo(16 / 9)
    // 공개 회차가 없으면 비율을 모른다 — 형식만으로 판정한다
    expect(ratios.has(empty.seriesId)).toBe(false)
    expect((await repo.findSeriesAspectRatios([])).size).toBe(0)
  })
  it('작가 페이지는 지금 볼 수 있는 회차만 첫 화와 최근 네 화로 읽는다', async () => {
    const data = await fixture('opening')
    const empty = await fixture('opening_none')
    const [one, two] = await Promise.all(
      [1, 2].map((number) =>
        database.season.create({
          data: {
            seriesId: data.seriesId,
            number,
            title: `S${String(number)}`,
          },
        }),
      ),
    )
    const rows = [
      { season: one, number: 1 },
      { season: one, number: 2 },
      { season: one, number: 3, hidden: true },
      { season: two, number: 1 },
      { season: two, number: 2 },
      { season: two, number: 3 },
    ]
    for (const [index, row] of rows.entries()) {
      const { assetId } =
        index === 0 ? data : await fixture(`opening_${String(index)}`)
      await database.videoAsset.update({
        where: { id: assetId },
        data: { status: 'READY', durationSec: 60 + index },
      })
      await database.episode.create({
        data: {
          seriesId: data.seriesId,
          seasonId: row.season?.id ?? null,
          assetId,
          number: row.number,
          title: `S${String(row.season?.number)}E${String(row.number)}`,
          status: 'PUBLISHED',
          visibility: row.hidden === true ? 'PRIVATE' : 'PUBLIC',
          publishedAt: new Date(),
        },
      })
    }

    const openings = await repo.listSeriesOpenings([
      data.seriesId,
      empty.seriesId,
    ])
    const opening = openings.get(data.seriesId)
    expect(opening?.episodeCount).toBe(5)
    expect(opening?.first).toMatchObject({
      title: 'S1E1',
      seasonNumber: 1,
      durationSec: 60,
    })
    expect(opening?.recent.map((episode) => episode.title)).toEqual([
      'S1E2',
      'S2E1',
      'S2E2',
      'S2E3',
    ])
    expect(openings.has(empty.seriesId)).toBe(false)
    expect((await repo.listSeriesOpenings([])).size).toBe(0)
  })
})
