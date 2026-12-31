import { randomInt } from 'node:crypto'

import {
  AppError,
  ROULETTE_SLOTS,
  rewardDay,
  rouletteSlotFor,
  type RewardClaim,
} from '@aidream/core'
import { recordRouletteSpin } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { getRewards } from './get-rewards'
import { assertRewardsEnabled } from './rewards-switch'

export interface SpinRouletteDependencies {
  /** 0 이상 100 미만의 정수. */
  readonly roll: () => number
  readonly record: typeof recordRouletteSpin
  readonly rewards: typeof getRewards
}

/** 하루 한 번의 룰렛. 결과는 서버가 뽑고, 앱은 `slotIndex` 에서 멈추기만 한다. */
export async function spinRoulette(
  session: RouteSession,
  now: Date,
  dependencies: SpinRouletteDependencies = {
    roll: () => randomInt(100),
    record: recordRouletteSpin,
    rewards: getRewards,
  },
): Promise<RewardClaim> {
  assertRewardsEnabled()
  const slotIndex = rouletteSlotFor(dependencies.roll())
  const slot = ROULETTE_SLOTS[slotIndex]
  if (slot === undefined) throw new AppError('E_INTERNAL')

  const isFirstToday = await dependencies.record(
    session.userId,
    rewardDay(now),
    slot.points,
  )
  return {
    points: isFirstToday ? slot.points : 0,
    slotIndex: isFirstToday ? slotIndex : null,
    rewards: await dependencies.rewards(session.userId, now),
  }
}
