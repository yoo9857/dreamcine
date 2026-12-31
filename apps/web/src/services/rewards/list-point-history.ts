import type { Page, PointHistoryEntry, PointHistoryQuery } from '@aidream/core'
import { listPointHistory as readPointHistory } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { assertRewardsEnabled } from './rewards-switch'

export interface ListPointHistoryDependencies {
  readonly read: typeof readPointHistory
}

/** 내 포인트 내역. 다른 사람의 것은 볼 방법이 없다. */
export function listPointHistory(
  session: RouteSession,
  query: PointHistoryQuery,
  dependencies: ListPointHistoryDependencies = { read: readPointHistory },
): Promise<Page<PointHistoryEntry>> {
  assertRewardsEnabled()
  return dependencies.read({
    userId: session.userId,
    limit: query.limit,
    ...(query.cursor === undefined ? {} : { cursor: query.cursor }),
  })
}
