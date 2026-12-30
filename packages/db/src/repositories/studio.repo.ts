import { LIMITS, type EpisodeStatus, type WorkType } from '@aidream/core'
import { Prisma } from '@prisma/client'
import { db } from '../client.js'
import { executeDb } from '../errors.js'

type AssetStatus = 'PENDING' | 'PROBING' | 'TRANSCODING' | 'READY' | 'FAILED'

export interface StudioTotals {
  readonly views: string
  readonly followers: number
  readonly likes: number
  readonly comments: number
}

export interface StudioWorkRecord {
  readonly id: string
  readonly title: string
  readonly workType: WorkType
  readonly posterKey: string | null
  readonly isCompleted: boolean
  readonly totalViews: string
  readonly updatedAt: Date
  readonly counts: Readonly<Partial<Record<EpisodeStatus, number>>>
  /** 최근 회차. 먼저 나온 것부터다. */
  readonly recent: readonly {
    readonly id: string
    readonly number: number
    readonly season: number
    readonly title: string
    readonly status: EpisodeStatus
    readonly publishAt: Date | null
    readonly thumbKey: string | null
    readonly assetId: string | null
    readonly assetStatus: AssetStatus | null
    readonly durationSec: number | null
  }[]
}

export interface StudioAssetRecord {
  readonly id: string
  readonly fileName: string
  readonly durationSec: number | null
  readonly posterKey: string | null
  readonly readyAt: Date | null
}

export interface StudioMediaRecord extends StudioAssetRecord {
  readonly status: 'PENDING' | 'PROBING' | 'TRANSCODING' | 'READY' | 'FAILED'
  readonly width: number | null
  readonly height: number | null
  readonly attemptCount: number
  readonly errorCode: string | null
  readonly createdAt: Date
  readonly episode: {
    readonly id: string
    readonly seriesId: string
    readonly title: string
  } | null
}

export interface StudioSeriesAnalyticsRecord {
  readonly series: {
    readonly id: string
    readonly title: string
  }
  readonly totals: {
    readonly episodes: number
    readonly views: string
    readonly impressions: string
    readonly likes: number
    readonly comments: number
    readonly shares: number
    readonly watchSeconds: string
    readonly uniqueViewers: number
    readonly completedViewers: number
  }
  readonly episodes: readonly {
    readonly id: string
    readonly title: string
    readonly number: number
    readonly status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'HIDDEN' | 'REMOVED'
    readonly seasonNumber: number | null
    readonly seasonTitle: string | null
    readonly thumbKey: string | null
    readonly assetStatus: AssetStatus | null
    readonly durationSec: number | null
    readonly viewCount: string
    readonly impressionCount: string
    readonly likeCount: number
    readonly commentCount: number
    readonly shareCount: number
    readonly avgWatchSec: number
    readonly uniqueViewers: number
    readonly completedViewers: number
    readonly publishedAt: Date | null
    readonly updatedAt: Date
  }[]
}

export function getStudioTotals(ownerId: string): Promise<StudioTotals> {
  return executeDb(async () => {
    const [user, sums] = await Promise.all([
      db.user.findUniqueOrThrow({
        where: { id: ownerId, deletedAt: null },
        select: { followerCount: true },
      }),
      db.episode.aggregate({
        where: { deletedAt: null, series: { ownerId, deletedAt: null } },
        _sum: { viewCount: true, likeCount: true, commentCount: true },
      }),
    ])
    return {
      views: (sums._sum.viewCount ?? 0n).toString(),
      followers: user.followerCount,
      likes: sums._sum.likeCount ?? 0,
      comments: sums._sum.commentCount ?? 0,
    }
  })
}

/** 스튜디오 첫 화면의 작품 목록. 작품마다 최근 회차 네 개까지 함께 준다. */
export function listStudioWorkRecords(
  ownerId: string,
): Promise<readonly StudioWorkRecord[]> {
  return executeDb(async () => {
    const [works, statuses] = await Promise.all([
      db.series.findMany({
        where: { ownerId, deletedAt: null },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: LIMITS.SERIES_PER_USER,
        select: {
          id: true,
          title: true,
          workType: true,
          posterKey: true,
          isCompleted: true,
          totalViews: true,
          updatedAt: true,
          episodes: {
            where: { deletedAt: null },
            orderBy: [{ season: { number: 'desc' } }, { number: 'desc' }],
            take: 4,
            select: {
              id: true,
              number: true,
              title: true,
              status: true,
              publishAt: true,
              thumbKey: true,
              durationSec: true,
              assetId: true,
              season: { select: { number: true } },
              asset: {
                select: { status: true, posterKey: true, durationSec: true },
              },
            },
          },
        },
      }),
      db.episode.groupBy({
        by: ['seriesId', 'status'],
        where: { deletedAt: null, series: { ownerId, deletedAt: null } },
        _count: { _all: true },
      }),
    ])
    const counts = new Map<string, Partial<Record<EpisodeStatus, number>>>()
    for (const row of statuses) {
      counts.set(row.seriesId, {
        ...counts.get(row.seriesId),
        [row.status]: row._count._all,
      })
    }
    return works.map((work) => ({
      id: work.id,
      title: work.title,
      workType: work.workType,
      posterKey: work.posterKey,
      isCompleted: work.isCompleted,
      totalViews: work.totalViews.toString(),
      updatedAt: work.updatedAt,
      counts: counts.get(work.id) ?? {},
      recent: [...work.episodes].reverse().map((episode) => ({
        id: episode.id,
        number: episode.number,
        season: episode.season?.number ?? 1,
        title: episode.title,
        status: episode.status,
        publishAt: episode.publishAt,
        thumbKey: episode.thumbKey ?? episode.asset?.posterKey ?? null,
        assetId: episode.assetId,
        assetStatus: episode.asset?.status ?? null,
        durationSec: episode.durationSec ?? episode.asset?.durationSec ?? null,
      })),
    }))
  })
}

export function listAvailableStudioAssets(
  ownerId: string,
  limit = 100,
): Promise<readonly StudioAssetRecord[]> {
  return executeDb(async () => {
    const rows = await db.videoAsset.findMany({
      where: {
        status: 'READY',
        episode: null,
        upload: { userId: ownerId },
      },
      orderBy: [{ readyAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: {
        id: true,
        durationSec: true,
        posterKey: true,
        readyAt: true,
        upload: { select: { fileName: true } },
      },
    })
    return rows.flatMap((row) =>
      row.upload === null
        ? []
        : [
            {
              id: row.id,
              fileName: row.upload.fileName,
              durationSec: row.durationSec,
              posterKey: row.posterKey,
              readyAt: row.readyAt,
            },
          ],
    )
  })
}

export function listStudioMediaRecords(
  ownerId: string,
  limit = 100,
): Promise<readonly StudioMediaRecord[]> {
  return executeDb(async () => {
    const rows = await db.videoAsset.findMany({
      where: { upload: { userId: ownerId } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: {
        id: true,
        status: true,
        durationSec: true,
        posterKey: true,
        width: true,
        height: true,
        attemptCount: true,
        errorCode: true,
        readyAt: true,
        createdAt: true,
        upload: { select: { fileName: true } },
        episode: {
          select: { id: true, seriesId: true, title: true },
        },
      },
    })
    return rows.flatMap((row) =>
      row.upload === null
        ? []
        : [
            {
              id: row.id,
              fileName: row.upload.fileName,
              status: row.status,
              durationSec: row.durationSec,
              posterKey: row.posterKey,
              width: row.width,
              height: row.height,
              attemptCount: row.attemptCount,
              errorCode: row.errorCode,
              readyAt: row.readyAt,
              createdAt: row.createdAt,
              episode: row.episode,
            },
          ],
    )
  })
}

export function getStudioSeriesAnalyticsRecord(
  ownerId: string,
  seriesId: string,
): Promise<StudioSeriesAnalyticsRecord | null> {
  return executeDb(async () => {
    const series = await db.series.findFirst({
      where: { id: seriesId, ownerId, deletedAt: null },
      select: { id: true, title: true },
    })
    if (series === null) return null

    const [episodes, viewers, completions, audience] = await Promise.all([
      db.episode.findMany({
        where: { seriesId, deletedAt: null },
        orderBy: [
          { season: { number: 'asc' } },
          { number: 'asc' },
          { id: 'asc' },
        ],
        select: {
          id: true,
          title: true,
          number: true,
          status: true,
          thumbKey: true,
          durationSec: true,
          viewCount: true,
          impressionCount: true,
          likeCount: true,
          commentCount: true,
          shareCount: true,
          avgWatchSec: true,
          publishedAt: true,
          updatedAt: true,
          season: { select: { number: true, title: true } },
          asset: {
            select: { status: true, durationSec: true, posterKey: true },
          },
        },
      }),
      db.watchProgress.groupBy({
        by: ['episodeId'],
        where: {
          episode: { seriesId, deletedAt: null },
          user: { deletedAt: null, status: 'ACTIVE' },
        },
        _count: { _all: true },
      }),
      db.watchProgress.groupBy({
        by: ['episodeId'],
        where: {
          completed: true,
          episode: { seriesId, deletedAt: null },
          user: { deletedAt: null, status: 'ACTIVE' },
        },
        _count: { _all: true },
      }),
      db.$queryRaw<{ uniqueViewers: unknown; completedViewers: unknown }[]>(
        Prisma.sql`
          SELECT COUNT(DISTINCT wp.user_id)::bigint AS "uniqueViewers",
                 COUNT(DISTINCT wp.user_id) FILTER (WHERE wp.completed)::bigint AS "completedViewers"
          FROM watch_progress wp
          INNER JOIN episode e ON e.id = wp.episode_id
          INNER JOIN "user" u ON u.id = wp.user_id
          WHERE e.series_id = ${seriesId}
            AND e.deleted_at IS NULL
            AND u.deleted_at IS NULL
            AND u.status = 'ACTIVE'::"UserStatus"
        `,
      ),
    ])
    const audienceRow = audience[0]
    const uniqueViewers = Number(asBigInt(audienceRow?.uniqueViewers ?? 0))
    const completedViewers = Number(
      asBigInt(audienceRow?.completedViewers ?? 0),
    )

    const viewerCounts = new Map(
      viewers.map((row) => [row.episodeId, row._count._all]),
    )
    const completionCounts = new Map(
      completions.map((row) => [row.episodeId, row._count._all]),
    )
    const mapped = episodes.map((episode) => ({
      id: episode.id,
      title: episode.title,
      number: episode.number,
      status: episode.status,
      seasonNumber: episode.season?.number ?? null,
      seasonTitle: episode.season?.title ?? null,
      thumbKey: episode.thumbKey ?? episode.asset?.posterKey ?? null,
      assetStatus: episode.asset?.status ?? null,
      durationSec: episode.durationSec ?? episode.asset?.durationSec ?? null,
      viewCount: episode.viewCount.toString(),
      impressionCount: episode.impressionCount.toString(),
      likeCount: episode.likeCount,
      commentCount: episode.commentCount,
      shareCount: episode.shareCount,
      avgWatchSec: episode.avgWatchSec,
      uniqueViewers: viewerCounts.get(episode.id) ?? 0,
      completedViewers: completionCounts.get(episode.id) ?? 0,
      publishedAt: episode.publishedAt,
      updatedAt: episode.updatedAt,
    }))

    return {
      series,
      totals: {
        episodes: mapped.length,
        views: episodes
          .reduce((sum, episode) => sum + episode.viewCount, 0n)
          .toString(),
        impressions: episodes
          .reduce((sum, episode) => sum + episode.impressionCount, 0n)
          .toString(),
        likes: episodes.reduce((sum, episode) => sum + episode.likeCount, 0),
        comments: episodes.reduce(
          (sum, episode) => sum + episode.commentCount,
          0,
        ),
        shares: episodes.reduce((sum, episode) => sum + episode.shareCount, 0),
        watchSeconds: episodes
          .reduce(
            (sum, episode) =>
              sum + episode.viewCount * BigInt(episode.avgWatchSec),
            0n,
          )
          .toString(),
        uniqueViewers,
        completedViewers,
      },
      episodes: mapped,
    }
  })
}

function asBigInt(value: unknown): bigint {
  if (typeof value === 'bigint') return value
  if (typeof value === 'number' && Number.isInteger(value)) return BigInt(value)
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return BigInt(value)
  throw new Error('unexpected aggregate')
}
