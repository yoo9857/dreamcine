import {
  rewardDay,
  type ClaimMissionInput,
  type RewardClaim,
} from '@aidream/core'
import { claimMission as recordMission } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { getRewards } from './get-rewards'
import { assertRewardsEnabled } from './rewards-switch'

export interface ClaimMissionDependencies {
  readonly record: typeof recordMission
  readonly rewards: typeof getRewards
}

/** 채운 보너스를 받는다. 아직이거나 이미 받았으면 0 점이고, 오류로 다루지 않는다. */
export async function claimMission(
  session: RouteSession,
  { kind }: ClaimMissionInput,
  now: Date,
  dependencies: ClaimMissionDependencies = {
    record: recordMission,
    rewards: getRewards,
  },
): Promise<RewardClaim> {
  assertRewardsEnabled()
  const result = await dependencies.record(
    session.userId,
    kind,
    rewardDay(now),
    now,
  )
  return {
    points: result.status === 'GRANTED' ? result.points : 0,
    slotIndex: null,
    rewards: await dependencies.rewards(session.userId, now),
  }
}
