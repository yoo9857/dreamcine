import {
  REWARD_POLICY,
  ROULETTE_SLOTS,
  attendanceBoard,
  rewardDay,
  type Rewards,
} from '@aidream/core'
import { readRewardState, type RewardStateRecord } from '@aidream/db'

import { storeAccountToken } from '@/src/services/membership/store-account-token'

import { assertRewardsEnabled, rewardedAdUnitId } from './rewards-switch'

export interface GetRewardsDependencies {
  readonly readState: typeof readRewardState
}

const NOTHING_YET: RewardStateRecord = {
  balance: 0,
  freeUsed: 0,
  attendance: { streakDay: 0, lastDay: null },
  spunToday: false,
  adsToday: 0,
  vip: null,
}

/** 보너스 화면의 모든 것. 비회원에게는 규칙과 빈 지갑을 보여 준다. */
export async function getRewards(
  userId: string | null,
  now: Date,
  dependencies: GetRewardsDependencies = { readState: readRewardState },
): Promise<Rewards> {
  assertRewardsEnabled()
  const today = rewardDay(now)
  const state =
    userId === null
      ? NOTHING_YET
      : await dependencies.readState(userId, today, now)

  return {
    balance: state.balance,
    freeEpisodesLeft: Math.max(0, REWARD_POLICY.FREE_EPISODES - state.freeUsed),
    episodeCost: REWARD_POLICY.EPISODE_COST,
    attendance: {
      points: [...REWARD_POLICY.ATTENDANCE_POINTS],
      ...attendanceBoard(state.attendance, today),
    },
    roulette: {
      slots: ROULETTE_SLOTS.map((slot) => ({ ...slot })),
      spunToday: state.spunToday,
    },
    ads: {
      isAvailable: rewardedAdUnitId() !== null,
      points: REWARD_POLICY.AD_POINTS,
      watchedToday: state.adsToday,
      dailyMax: REWARD_POLICY.AD_DAILY_MAX,
    },
    vip: {
      isActive: state.vip !== null,
      expiresAt: state.vip?.expiresAt.toISOString() ?? null,
      willRenew: state.vip?.willRenew ?? false,
    },
    storeAccountToken: userId === null ? null : storeAccountToken(userId),
  }
}
