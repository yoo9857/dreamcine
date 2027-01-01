import {
  MISSIONS,
  MissionKind,
  REWARD_POLICY,
  ROULETTE_SLOTS,
  attendanceBoard,
  newMemberBoost,
  rewardDay,
  type Rewards,
} from '@aidream/core'
import {
  missionProgress,
  readRewardState,
  type RewardStateRecord,
} from '@aidream/db'

import { appStoreBundleId } from '@/src/services/membership/app-store-transaction'
import { playStoreSettings } from '@/src/services/membership/play-store-settings'
import { storeAccountToken } from '@/src/services/membership/store-account-token'

import { assertRewardsEnabled, rewardedAdUnitId } from './rewards-switch'

export interface GetRewardsDependencies {
  readonly readState: typeof readRewardState
}

const NOTHING_YET: RewardStateRecord = {
  balance: 0,
  earnedToday: 0,
  freeUsed: 0,
  attendance: { streakDay: 0, lastDay: null },
  spunToday: false,
  adsToday: 0,
  vip: null,
  joinedAt: null,
  watch: { watchedSec: 0, homeSec: 0 },
  missionsClaimed: [],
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

  const boostEndsAt =
    state.joinedAt === null ? null : newMemberBoost(state.joinedAt, now)

  return {
    balance: state.balance,
    earnedToday: state.earnedToday,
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
      store: state.vip?.store ?? null,
    },
    missions: MissionKind.map((kind) => {
      const isClaimed = state.missionsClaimed.includes(kind)
      const { points, goal } = MISSIONS[kind]
      return {
        kind,
        points,
        goal,
        progress: isClaimed ? goal : missionProgress(kind, state.watch),
        isClaimed,
      }
    }),
    boost:
      boostEndsAt === null
        ? null
        : {
            multiplier: REWARD_POLICY.NEW_MEMBER_MULTIPLIER,
            endsAt: boostEndsAt.toISOString(),
          },
    stores: {
      appStore: appStoreBundleId() !== null,
      playStore: playStoreSettings() !== null,
    },
    storeAccountToken: userId === null ? null : storeAccountToken(userId),
  }
}
