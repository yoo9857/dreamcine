import {
  parseCreatorSurvey,
  summarizeCreatorSurveys,
  type CreatorSurvey,
  type CreatorSurveySummary,
} from '@aidream/core'
import {
  Prisma,
  type AssetStatus,
  type CreatorApplicationStatus,
  type EpisodeStatus,
  type UserRole,
} from '@prisma/client'

import { db } from '../client.js'
import { decodeCursor, encodeCursor } from '../cursor.js'
import { executeDb } from '../errors.js'
import { mapUser } from '../mappers/user.mapper.js'
import { CREATOR_APPLICATION_ROUND } from './creator-application.repo.js'

export interface AdminPage<T> {
  readonly items: readonly T[]
  readonly nextCursor: string | null
}

function cursorWhere(cursor: string | undefined):
  | Record<string, never>
  | {
      OR: (
        | { createdAt: { lt: Date } }
        | { createdAt: Date; id: { lt: string } }
      )[]
    } {
  if (cursor === undefined) return {}
  const value = decodeCursor(cursor)
  if (typeof value.k !== 'string') return {}
  const createdAt = new Date(value.k)
  if (Number.isNaN(createdAt.getTime())) return {}
  return {
    OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: value.id } }],
  }
}

function pageResult<T extends { id: string; createdAt: Date }>(
  rows: readonly T[],
  limit: number,
): AdminPage<T> {
  const hasNext = rows.length > limit
  const items = hasNext ? rows.slice(0, limit) : rows
  const last = items.at(-1)
  return {
    items,
    nextCursor:
      hasNext && last !== undefined
        ? encodeCursor({ k: last.createdAt.toISOString(), id: last.id })
        : null,
  }
}

export interface AdminCreatorApplication {
  readonly id: string
  readonly displayName: string
  readonly email: string
  readonly track: string | null
  readonly referralSource: string | null
  readonly portfolioUrl: string
  readonly additionalPortfolioUrls: readonly string[]
  readonly socialUrl: string | null
  readonly experience: string | null
  readonly pitch: string
  readonly survey: CreatorSurvey | null
  readonly round: string
  readonly status: string
  readonly createdAt: Date
  readonly updatedAt: Date
}

function withParsedSurvey<T extends { survey: unknown }>(
  row: T,
): Omit<T, 'survey'> & { survey: CreatorSurvey | null } {
  return { ...row, survey: parseCreatorSurvey(row.survey) }
}

export function listCreatorApplicationsForAdmin(options: {
  limit: number
  cursor?: string
  query?: string
  status?: CreatorApplicationStatus
}): Promise<AdminPage<AdminCreatorApplication>> {
  return executeDb(async () => {
    const rows = await db.creatorApplication.findMany({
      where: {
        AND: [
          cursorWhere(options.cursor),
          options.status === undefined ? {} : { status: options.status },
          options.query === undefined
            ? {}
            : {
                OR: [
                  {
                    displayName: {
                      contains: options.query,
                      mode: 'insensitive' as const,
                    },
                  },
                  {
                    email: {
                      contains: options.query,
                      mode: 'insensitive' as const,
                    },
                  },
                ],
              },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: options.limit + 1,
    })
    return pageResult(rows.map(withParsedSurvey), options.limit)
  })
}

export function getCreatorReferralCounts(): Promise<
  readonly { referralSource: string | null; count: number }[]
> {
  return executeDb(async () => {
    const rows = await db.creatorApplication.groupBy({
      by: ['referralSource'],
      where: { round: CREATOR_APPLICATION_ROUND },
      _count: { _all: true },
    })
    return rows.map((row) => ({
      referralSource: row.referralSource,
      count: row._count._all,
    }))
  })
}

/** 현재 모집의 설문 응답을 문항별로 센다. 검색·상태 필터와 무관하다. */
export function getCreatorSurveySummary(): Promise<CreatorSurveySummary> {
  return executeDb(async () => {
    const rows = await db.creatorApplication.findMany({
      where: {
        round: CREATOR_APPLICATION_ROUND,
        survey: { not: Prisma.DbNull },
      },
      select: { survey: true },
    })
    return summarizeCreatorSurveys(
      rows.flatMap((row) => {
        const survey = parseCreatorSurvey(row.survey)
        return survey === null ? [] : [survey]
      }),
    )
  })
}

export function updateCreatorApplicationStatus(
  id: string,
  status: CreatorApplicationStatus,
): Promise<AdminCreatorApplication> {
  return executeDb(async () =>
    withParsedSurvey(
      await db.creatorApplication.update({ where: { id }, data: { status } }),
    ),
  )
}

/** 지원자의 삭제 요청을 처리한다. 설문 답까지 함께 사라지며 되돌릴 수 없다. */
export function deleteCreatorApplication(id: string): Promise<void> {
  return executeDb(async () => {
    await db.creatorApplication.delete({ where: { id }, select: { id: true } })
  })
}

/** 설문 답만 지운다. 지원 정보와 심사 상태는 그대로 둔다. */
export function clearCreatorApplicationSurvey(id: string): Promise<void> {
  return executeDb(async () => {
    await db.creatorApplication.update({
      where: { id },
      data: { survey: Prisma.DbNull },
      select: { id: true },
    })
  })
}

export interface AdminContentItem {
  readonly id: string
  readonly title: string
  readonly status: string
  readonly visibility: string
  readonly viewCount: string
  readonly likeCount: number
  readonly publishedAt: Date | null
  readonly createdAt: Date
  readonly series: {
    readonly title: string
    readonly owner: { readonly handle: string }
  }
  readonly asset: { readonly status: string } | null
}

export function listContentForAdmin(options: {
  limit: number
  cursor?: string
  query?: string
  status?: EpisodeStatus
}): Promise<AdminPage<AdminContentItem>> {
  return executeDb(async () => {
    const rows = await db.episode.findMany({
      where: {
        deletedAt: null,
        AND: [
          cursorWhere(options.cursor),
          options.status === undefined ? {} : { status: options.status },
          options.query === undefined
            ? {}
            : {
                OR: [
                  {
                    title: {
                      contains: options.query,
                      mode: 'insensitive' as const,
                    },
                  },
                  {
                    series: {
                      title: {
                        contains: options.query,
                        mode: 'insensitive' as const,
                      },
                    },
                  },
                ],
              },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: options.limit + 1,
      select: {
        id: true,
        title: true,
        status: true,
        visibility: true,
        viewCount: true,
        likeCount: true,
        publishedAt: true,
        createdAt: true,
        series: {
          select: { title: true, owner: { select: { handle: true } } },
        },
        asset: { select: { status: true } },
      },
    })
    return pageResult(
      rows.map((row) => ({ ...row, viewCount: row.viewCount.toString() })),
      options.limit,
    )
  })
}

export interface AdminAssetItem {
  readonly id: string
  readonly status: string
  readonly fileName: string
  readonly ownerHandle: string
  readonly episodeTitle: string | null
  readonly sizeBytes: string | null
  readonly durationSec: number | null
  readonly attemptCount: number
  readonly errorCode: string | null
  readonly errorDetail: string | null
  readonly createdAt: Date
  readonly updatedAt: Date
}

export function listAssetsForAdmin(options: {
  limit: number
  cursor?: string
  status?: AssetStatus
}): Promise<AdminPage<AdminAssetItem>> {
  return executeDb(async () => {
    const rows = await db.videoAsset.findMany({
      where: {
        AND: [
          cursorWhere(options.cursor),
          options.status === undefined ? {} : { status: options.status },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: options.limit + 1,
      include: {
        upload: {
          select: { fileName: true, user: { select: { handle: true } } },
        },
        episode: { select: { title: true } },
      },
    })
    return pageResult(
      rows.map((row) => ({
        id: row.id,
        status: row.status,
        fileName: row.upload?.fileName ?? '원본 정보 없음',
        ownerHandle: row.upload?.user.handle ?? 'unknown',
        episodeTitle: row.episode?.title ?? null,
        sizeBytes: row.sizeBytes?.toString() ?? null,
        durationSec: row.durationSec,
        attemptCount: row.attemptCount,
        errorCode: row.errorCode,
        errorDetail: row.errorDetail,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      })),
      options.limit,
    )
  })
}

export function setUserRoleForAdmin(input: {
  userId: string
  role: UserRole
  grantedBy: string
  reason: string
}): Promise<void> {
  return executeDb(() =>
    db.$transaction(async (transaction) => {
      const user = await transaction.user.findUniqueOrThrow({
        where: { id: input.userId, deletedAt: null },
        select: { role: true, email: true },
      })
      if (user.role === input.role) return
      await transaction.user.update({
        where: { id: input.userId },
        data: {
          role: input.role,
          roleGrantedAt: new Date(),
          roleGrantedBy: input.grantedBy,
        },
      })
      await transaction.roleGrant.create({
        data: {
          userId: input.userId,
          fromRole: user.role,
          toRole: input.role,
          grantedBy: input.grantedBy,
          reason: input.reason,
        },
      })
      await transaction.authAuditLog.create({
        data: {
          userId: input.userId,
          email: user.email,
          kind: 'ROLE_CHANGED',
          detail: `${user.role} -> ${input.role}: ${input.reason}`,
        },
      })
      await transaction.session.deleteMany({ where: { userId: input.userId } })
    }),
  )
}

export function listRecentRoleGrants(limit = 20) {
  return executeDb(() =>
    db.roleGrant.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: {
        user: { select: { handle: true, displayName: true } },
        granter: { select: { handle: true } },
      },
    }),
  )
}

export interface AdminUserDetail {
  readonly user: ReturnType<typeof mapUser>
  readonly counts: {
    readonly sessions: number
    readonly reports: number
    readonly comments: number
    readonly likes: number
  }
  readonly series: readonly {
    readonly id: string
    readonly slug: string
    readonly title: string
    readonly episodeCount: number
    readonly totalViews: string
    readonly createdAt: Date
  }[]
  readonly roleGrants: readonly {
    readonly id: string
    readonly fromRole: string
    readonly toRole: string
    readonly reason: string | null
    readonly createdAt: Date
    readonly granter: { readonly handle: string } | null
  }[]
  readonly authEvents: readonly {
    readonly id: string
    readonly kind: string
    readonly success: boolean
    readonly detail: string | null
    readonly createdAt: Date
  }[]
  readonly consents: readonly {
    readonly id: string
    readonly kind: string
    readonly version: string
    readonly granted: boolean
    readonly grantedAt: Date
    readonly revokedAt: Date | null
  }[]
}

export function getUserDetailForAdmin(
  userId: string,
): Promise<AdminUserDetail | null> {
  return executeDb(async () => {
    const row = await db.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: {
        _count: {
          select: {
            sessions: true,
            reportsMade: true,
            comments: true,
            likes: true,
          },
        },
        series: {
          where: { deletedAt: null },
          orderBy: [{ totalViews: 'desc' }, { createdAt: 'desc' }],
          take: 5,
          select: {
            id: true,
            slug: true,
            title: true,
            episodeCount: true,
            totalViews: true,
            createdAt: true,
          },
        },
        roleGrants: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 8,
          select: {
            id: true,
            fromRole: true,
            toRole: true,
            reason: true,
            createdAt: true,
            granter: { select: { handle: true } },
          },
        },
        authEvents: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 10,
          select: {
            id: true,
            kind: true,
            success: true,
            detail: true,
            createdAt: true,
          },
        },
        consents: {
          orderBy: [{ grantedAt: 'desc' }, { id: 'desc' }],
          take: 12,
          select: {
            id: true,
            kind: true,
            version: true,
            granted: true,
            grantedAt: true,
            revokedAt: true,
          },
        },
      },
    })
    if (row === null) return null
    const { _count, series, roleGrants, authEvents, consents, ...user } = row
    return {
      user: mapUser(user),
      counts: {
        sessions: _count.sessions,
        reports: _count.reportsMade,
        comments: _count.comments,
        likes: _count.likes,
      },
      series: series.map((item) => ({
        ...item,
        totalViews: item.totalViews.toString(),
      })),
      roleGrants,
      authEvents,
      consents,
    }
  })
}
