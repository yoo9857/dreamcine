import { z } from 'zod'

import { PointEntryKind } from '../enums.js'
import { PaginationSchema } from './pagination.schema.js'

/** 보너스 화면이 보여 주는 모든 것. 비회원에게는 규칙만 담아 준다. */
export const RewardsSchema = z.object({
  balance: z.number().int().min(0),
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
  }),
  /** 구매할 때 App Store 거래에 새겨, 산 사람과 쓰는 사람이 같은지 확인한다. */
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

export type Rewards = z.infer<typeof RewardsSchema>
export type RewardClaim = z.infer<typeof RewardClaimSchema>
export type EpisodeUnlock = z.infer<typeof EpisodeUnlockSchema>
export type PointHistoryEntry = z.infer<typeof PointHistoryEntrySchema>
export type PointHistoryQuery = z.infer<typeof PointHistoryQuerySchema>
export type RegisterAppleMembershipInput = z.infer<
  typeof RegisterAppleMembershipSchema
>
