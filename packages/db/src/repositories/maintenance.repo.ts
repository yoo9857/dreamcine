import { db } from '../client.js'
import { executeDb } from '../errors.js'

export interface PurgeDataInput {
  readonly now: Date
  readonly dryRun: boolean
  readonly limit: number
}

export interface PurgeDataResult {
  readonly candidates: number
  readonly deleted: number
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 크리에이터 지원 정보의 보관 기간. 처리방침 2항의 "마지막으로 제출한 날부터 1년"이다.
 * 윤년에도 1년을 채우기 전에 지우지 않도록 366일로 잡는다.
 */
export const CREATOR_APPLICATION_RETENTION_DAYS = 366

export function purgeExpiredData(
  input: PurgeDataInput,
): Promise<PurgeDataResult> {
  return executeDb(async () => {
    const softDeleteBefore = new Date(
      input.now.getTime() - 90 * 24 * 60 * 60 * 1000,
    )
    const sessionBefore = new Date(
      input.now.getTime() - 7 * 24 * 60 * 60 * 1000,
    )
    // privacyConsentAt 은 제출할 때마다 새로 찍힌다. updatedAt 은 관리자가 검토
    // 상태를 바꿔도 움직이므로 보관 기간의 기준으로 쓰지 않는다.
    const applicationBefore = new Date(
      input.now.getTime() - CREATOR_APPLICATION_RETENTION_DAYS * DAY_MS,
    )
    const [
      applications,
      comments,
      episodes,
      series,
      users,
      sessions,
      notifications,
      tokens,
    ] = await Promise.all([
      db.creatorApplication.count({
        where: { privacyConsentAt: { lt: applicationBefore } },
      }),
      db.comment.count({ where: { deletedAt: { lt: softDeleteBefore } } }),
      db.episode.count({ where: { deletedAt: { lt: softDeleteBefore } } }),
      db.series.count({ where: { deletedAt: { lt: softDeleteBefore } } }),
      db.user.count({
        where: {
          deletedAt: { lt: softDeleteBefore },
          deletionRequest: { is: null },
        },
      }),
      db.session.count({ where: { expires: { lt: sessionBefore } } }),
      db.notification.count({
        where: { createdAt: { lt: softDeleteBefore } },
      }),
      db.verificationToken.count({ where: { expires: { lt: input.now } } }),
    ])
    const candidates =
      applications +
      comments +
      episodes +
      series +
      users +
      sessions +
      notifications +
      tokens
    if (input.dryRun || candidates === 0) return { candidates, deleted: 0 }

    let remaining = input.limit
    let deleted = 0
    const take = (): number => Math.max(0, remaining)
    // 처리방침에 기한을 적은 정보라, 다른 정리가 상한을 다 써도 밀리지 않게 먼저 지운다.
    const applicationRows = await db.creatorApplication.findMany({
      where: { privacyConsentAt: { lt: applicationBefore } },
      select: { id: true },
      take: take(),
    })
    if (applicationRows.length > 0) {
      deleted += (
        await db.creatorApplication.deleteMany({
          where: {
            id: { in: applicationRows.map((row) => row.id) },
            // 고른 뒤 지우기 전에 다시 제출한 지원서는 남긴다.
            privacyConsentAt: { lt: applicationBefore },
          },
        })
      ).count
      remaining = input.limit - deleted
    }
    const commentRows = await db.comment.findMany({
      where: { deletedAt: { lt: softDeleteBefore } },
      select: { id: true },
      take: take(),
    })
    if (commentRows.length > 0) {
      deleted += (
        await db.comment.deleteMany({
          where: { id: { in: commentRows.map((row) => row.id) } },
        })
      ).count
      remaining = input.limit - deleted
    }
    const episodeRows = await db.episode.findMany({
      where: { deletedAt: { lt: softDeleteBefore } },
      select: { id: true },
      take: take(),
    })
    if (episodeRows.length > 0) {
      deleted += (
        await db.episode.deleteMany({
          where: { id: { in: episodeRows.map((row) => row.id) } },
        })
      ).count
      remaining = input.limit - deleted
    }
    const seriesRows = await db.series.findMany({
      where: { deletedAt: { lt: softDeleteBefore } },
      select: { id: true },
      take: take(),
    })
    if (seriesRows.length > 0) {
      deleted += (
        await db.series.deleteMany({
          where: { id: { in: seriesRows.map((row) => row.id) } },
        })
      ).count
      remaining = input.limit - deleted
    }
    const userRows = await db.user.findMany({
      where: {
        deletedAt: { lt: softDeleteBefore },
        deletionRequest: { is: null },
      },
      select: { id: true },
      take: take(),
    })
    if (userRows.length > 0) {
      deleted += (
        await db.user.deleteMany({
          where: { id: { in: userRows.map((row) => row.id) } },
        })
      ).count
      remaining = input.limit - deleted
    }
    const sessionRows = await db.session.findMany({
      where: { expires: { lt: sessionBefore } },
      select: { id: true },
      take: take(),
    })
    if (sessionRows.length > 0) {
      deleted += (
        await db.session.deleteMany({
          where: { id: { in: sessionRows.map((row) => row.id) } },
        })
      ).count
      remaining = input.limit - deleted
    }
    const notificationRows = await db.notification.findMany({
      where: { createdAt: { lt: softDeleteBefore } },
      select: { id: true },
      take: take(),
    })
    if (notificationRows.length > 0) {
      deleted += (
        await db.notification.deleteMany({
          where: { id: { in: notificationRows.map((row) => row.id) } },
        })
      ).count
      remaining = input.limit - deleted
    }
    const tokenRows = await db.verificationToken.findMany({
      where: { expires: { lt: input.now } },
      select: { token: true },
      take: take(),
    })
    if (tokenRows.length > 0) {
      deleted += (
        await db.verificationToken.deleteMany({
          where: { token: { in: tokenRows.map((row) => row.token) } },
        })
      ).count
    }
    return { candidates, deleted }
  })
}
