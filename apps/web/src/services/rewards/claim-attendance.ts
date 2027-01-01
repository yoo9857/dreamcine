import { rewardDay, type RewardClaim } from '@aidream/core'
import { claimAttendance as recordAttendance } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { getRewards } from './get-rewards'
import { assertRewardsEnabled } from './rewards-switch'

export interface ClaimAttendanceDependencies {
  readonly record: typeof recordAttendance
  readonly rewards: typeof getRewards
}

/** 오늘 출석한다. 이미 했으면 0점을 주고, 오류로 다루지 않는다. */
export async function claimAttendance(
  session: RouteSession,
  now: Date,
  dependencies: ClaimAttendanceDependencies = {
    record: recordAttendance,
    rewards: getRewards,
  },
): Promise<RewardClaim> {
  assertRewardsEnabled()
  const points = await dependencies.record(session.userId, rewardDay(now), now)
  return {
    points,
    slotIndex: null,
    rewards: await dependencies.rewards(session.userId, now),
  }
}
