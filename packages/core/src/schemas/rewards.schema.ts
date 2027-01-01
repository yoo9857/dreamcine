import { z } from 'zod'

import { MissionKind, PointEntryKind, StoreKind } from '../enums.js'
import { WATCH_REPORT_MAX_SEC } from '../rules/rewards.js'
import { PaginationSchema } from './pagination.schema.js'

/** 보너스 화면이 보여 주는 모든 것. 비회원에게는 규칙만 담아 준다. */
export const RewardsSchema = z.object({
  balance: z.number().int().min(0),
  /** 오늘(한국 날짜) 받은 것의 합. 쓴 것은 빼지 않는다. 옛 앱은 모르는 칸이라 지나친다. (T22) */
  earnedToday: z.number().int().min(0),
  freeEpisodesLeft: z.number().int().min(0),
  episodeCost: z.number().int().positive(),
  attendance: z.object({
    points: z.array(z.number().int().positive()),
    streakDay: z.number().int().min(0),
    claimedToday: z.boolean(),
  }),
  roulette: z.object({
    slots: z.array(
      z.object({
        points: z.number().int().positive(),
        percent: z.number().int().positive(),
      }),
    ),
    spunToday: z.boolean(),
  }),
  ads: z.object({
    /** 광고사가 연결되어 있는가. 거짓이면 화면에서 뺀다. */
    isAvailable: z.boolean(),
    points: z.number().int().positive(),
    watchedToday: z.number().int().min(0),
    dailyMax: z.number().int().positive(),
  }),
  vip: z.object({
    isActive: z.boolean(),
    expiresAt: z.string().datetime().nullable(),
    willRenew: z.boolean(),
    /** 산 곳. 관리와 해지는 그 스토어에서만 할 수 있다. (T22) */
    store: z.enum(StoreKind).nullable(),
  }),
  /** 시청과 알림 보너스. 옛 앱은 모르는 칸이라 지나친다. (T22) */
  missions: z.array(
    z.object({
      kind: z.enum(MissionKind),
      /** 곱하기 전의 값. */
      points: z.number().int().positive(),
      progress: z.number().int().min(0),
      goal: z.number().int().positive(),
      isClaimed: z.boolean(),
    }),
  ),
  /** 신규 회원 보너스. 기간이 끝났거나 비회원이면 `null`. */
  boost: z
    .object({
      multiplier: z.number().int().positive(),
      endsAt: z.string().datetime(),
    })
    .nullable(),
  /** 이 서버가 결제를 확인해 줄 수 있는 스토어. 꺼져 있으면 앱은 구매 단추를 숨긴다. */
  stores: z.object({ appStore: z.boolean(), playStore: z.boolean() }),
  /** 구매할 때 스토어 거래에 새겨, 산 사람과 쓰는 사람이 같은지 확인한다. */
  storeAccountToken: z.string().uuid().nullable(),
})

/** 출석과 룰렛의 결과. 오늘 이미 받았으면 `points` 가 0 이다. */
export const RewardClaimSchema = z.object({
  points: z.number().int().min(0),
  /** 룰렛이 멈출 칸. 출석이거나 이미 돌렸으면 `null`. */
  slotIndex: z.number().int().min(0).nullable(),
  rewards: RewardsSchema,
})

export const EpisodeUnlockSchema = z.object({
  /** 거짓이면 포인트가 모자란다. 아무것도 쓰지 않았다. */
  isOpen: z.boolean(),
  /** 이번 요청으로 쓴 것. 이미 열려 있었으면 `NONE`. */
  spent: z.enum(['NONE', 'FREE', 'POINTS']),
  rewards: RewardsSchema,
})

/** 포인트 내역 한 줄. 쓴 것은 `amount` 가 음수다. */
export const PointHistoryEntrySchema = z.object({
  id: z.string().min(1),
  kind: z.enum(PointEntryKind),
  amount: z.number().int(),
  createdAt: z.string().datetime(),
  /** 회차를 연 내역에만 있다. 지워진 회차면 `null`. */
  episode: z.object({ id: z.string(), title: z.string() }).nullable(),
})

export const PointHistoryQuerySchema = PaginationSchema

export const RegisterAppleMembershipSchema = z.object({
  signedTransaction: z.string().min(1).max(20_000),
})

/** Play 결제 라이브러리가 준 구매 토큰. 상품과 기간은 Google 에 물어서 안다. */
export const RegisterPlayMembershipSchema = z.object({
  purchaseToken: z.string().min(1).max(2_000),
})

/** 앱이 실제로 튼 시간. 얼마를 인정할지는 서버가 정한다. */
export const ReportWatchSchema = z.object({
  episodeId: z.string().min(1).max(64),
  seconds: z.number().int().min(1).max(WATCH_REPORT_MAX_SEC),
  /** 홈에서 고른 작품인가. */
  isFromHome: z.boolean(),
})

export const ClaimMissionSchema = z.object({ kind: z.enum(MissionKind) })

export type RegisterPlayMembershipInput = z.infer<
  typeof RegisterPlayMembershipSchema
>
export type ReportWatchInput = z.infer<typeof ReportWatchSchema>
export type ClaimMissionInput = z.infer<typeof ClaimMissionSchema>
export type Rewards = z.infer<typeof RewardsSchema>
export type RewardClaim = z.infer<typeof RewardClaimSchema>
export type EpisodeUnlock = z.infer<typeof EpisodeUnlockSchema>
export type PointHistoryEntry = z.infer<typeof PointHistoryEntrySchema>
export type PointHistoryQuery = z.infer<typeof PointHistoryQuerySchema>
export type RegisterAppleMembershipInput = z.infer<
  typeof RegisterAppleMembershipSchema
>
