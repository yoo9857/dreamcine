import { AppError } from '@aidream/core'

/** 포인트와 VIP 는 이 스위치가 켜져 있을 때만 있다. (T21) */
export function rewardsEnabled(): boolean {
  return process.env.REWARDS_ENABLED === 'true'
}

/** 켜지 않은 기능은 없는 주소와 같다. */
export function assertRewardsEnabled(): void {
  if (!rewardsEnabled()) throw new AppError('E_NOT_FOUND')
}

/** 보상형 광고의 단위 ID. 등록하지 않았으면 `null` 이고 광고 미션을 보이지 않는다. */
export function rewardedAdUnitId(): string | null {
  const value = process.env.ADMOB_REWARDED_UNIT_ID?.trim()
  return value === undefined || value === '' ? null : value
}
