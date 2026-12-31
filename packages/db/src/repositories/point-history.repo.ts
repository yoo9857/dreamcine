import { AppError, type Page, type PointHistoryEntry } from '@aidream/core'

import { db } from '../client.js'
import { decodeCursor, encodeCursor } from '../cursor.js'
import { executeDb } from '../errors.js'

function readCursor(cursor: string): { createdAt: Date; id: string } {
  const { k, id } = decodeCursor(cursor)
  const createdAt = new Date(k)
  if (Number.isNaN(createdAt.getTime())) {
    throw new AppError('E_FEED_INVALID_CURSOR')
  }
  return { createdAt, id }
}

/** 포인트가 들어오고 나간 내역. 최근 것부터 준다. */
export function listPointHistory(options: {
  readonly userId: string
  readonly limit: number
  readonly cursor?: string
}): Promise<Page<PointHistoryEntry>> {
  return executeDb(async () => {
    const before =
      options.cursor === undefined ? null : readCursor(options.cursor)
    const rows = await db.pointEntry.findMany({
      where: {
        userId: options.userId,
        ...(before === null
          ? {}
          : {
              OR: [
                { createdAt: { lt: before.createdAt } },
                { createdAt: before.createdAt, id: { lt: before.id } },
              ],
            }),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: options.limit + 1,
      select: {
        id: true,
        kind: true,
        amount: true,
        createdAt: true,
        episode: { select: { id: true, title: true, deletedAt: true } },
      },
    })
    const items = rows.slice(0, options.limit)
    const last = items.at(-1)
    return {
      items: items.map(({ createdAt, episode, ...entry }) => ({
        ...entry,
        createdAt: createdAt.toISOString(),
        // 지워진 회차의 제목은 되살리지 않는다.
        episode:
          episode === null || episode.deletedAt !== null
            ? null
            : { id: episode.id, title: episode.title },
      })),
      nextCursor:
        rows.length > options.limit && last !== undefined
          ? encodeCursor({ k: last.createdAt.toISOString(), id: last.id })
          : null,
    }
  })
}
