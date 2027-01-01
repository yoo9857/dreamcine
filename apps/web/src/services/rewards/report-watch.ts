import {
  AppError,
  rewardDay,
  type ReportWatchInput,
  type WorkType,
} from '@aidream/core'
import { addWatchTime, findPublishedWorkType } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { assertRewardsEnabled } from './rewards-switch'

/** 홈 보너스는 드라마와 영화를 볼 때만 쌓인다. */
const DRAMAS: ReadonlySet<WorkType> = new Set(['SERIES', 'FILM'])

export interface ReportWatchDependencies {
  readonly workTypeOf: typeof findPublishedWorkType
  readonly add: typeof addWatchTime
}

/** 본 시간을 적는다. 작품의 종류는 앱의 말이 아니라 우리 기록으로 본다. */
export async function reportWatch(
  session: RouteSession,
  input: ReportWatchInput,
  now: Date,
  dependencies: ReportWatchDependencies = {
    workTypeOf: findPublishedWorkType,
    add: addWatchTime,
  },
): Promise<void> {
  assertRewardsEnabled()
  const workType = await dependencies.workTypeOf(input.episodeId)
  if (workType === null) throw new AppError('E_EPISODE_NOT_FOUND')
  await dependencies.add(
    session.userId,
    rewardDay(now),
    input.seconds,
    input.isFromHome && DRAMAS.has(workType),
    now,
  )
}
