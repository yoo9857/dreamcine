import { AppError, rewardDay } from '@aidream/core'
import {
  grantAdReward as recordAdReward,
  type AdRewardResult,
} from '@aidream/db'

import { verifyAdCallback, type AdCallback } from '@/src/lib/admob-callback'
import { getLogger } from '@/src/lib/logger'

import { assertRewardsEnabled, rewardedAdUnitId } from './rewards-switch'

const HOUR_MS = 60 * 60 * 1000
const CLOCK_SKEW_MS = 5 * 60 * 1000

export type AdRewardOutcome =
  | AdRewardResult
  | 'OTHER_UNIT'
  | 'STALE'
  | 'NO_USER_ID'

export interface GrantAdRewardDependencies {
  readonly verify: (rawQuery: string) => Promise<AdCallback>
  readonly record: typeof recordAdReward
}

/** 전체 ID(`ca-app-pub-…/123`)와 알림에 오는 뒷부분(`123`)을 같은 것으로 본다. */
function unitNumber(unitId: string): string {
  return unitId.slice(unitId.lastIndexOf('/') + 1)
}

/**
 * 광고사가 "이 사람이 광고를 다 봤다" 고 서명해 알려 오면 포인트를 준다.
 *
 * 서명이 맞으면 주지 않기로 한 경우에도 정상으로 답한다. 광고사는 200 이 아니면
 * 같은 알림을 다시 보내고, 관리 화면의 주소 확인도 200 을 기대한다.
 */
export async function grantAdReward(
  rawQuery: string,
  now: Date,
  dependencies: GrantAdRewardDependencies = {
    verify: verifyAdCallback,
    record: recordAdReward,
  },
): Promise<AdRewardOutcome> {
  assertRewardsEnabled()
  const unitId = rewardedAdUnitId()
  if (unitId === null) throw new AppError('E_NOT_FOUND')

  const callback = await dependencies.verify(rawQuery)
  const outcome = await decide(callback, unitId, now, dependencies)
  if (outcome !== 'GRANTED') {
    getLogger().warn(
      { outcome, transactionId: callback.transactionId },
      'ad reward not granted',
    )
  }
  return outcome
}

async function decide(
  callback: AdCallback,
  unitId: string,
  now: Date,
  dependencies: GrantAdRewardDependencies,
): Promise<AdRewardOutcome> {
  if (unitNumber(callback.adUnit) !== unitNumber(unitId)) return 'OTHER_UNIT'
  const age = now.getTime() - callback.rewardedAt.getTime()
  if (age > HOUR_MS || age < -CLOCK_SKEW_MS) return 'STALE'
  if (callback.userId === null) return 'NO_USER_ID'
  return dependencies.record(
    callback.userId,
    rewardDay(now),
    callback.transactionId,
  )
}
