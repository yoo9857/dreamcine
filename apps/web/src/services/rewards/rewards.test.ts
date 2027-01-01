import {
  REWARD_POLICY,
  ROULETTE_SLOTS,
  RewardsSchema,
  type Rewards,
} from '@aidream/core'
import type { PlaybackEpisodeRecord, RewardStateRecord } from '@aidream/db'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AdCallback } from '@/src/lib/admob-callback'
import { routeSessionFixture } from '@/src/test-support/session-fixtures'

import { claimAttendance } from './claim-attendance'
import { claimMission } from './claim-mission'
import { getPlaybackAccess } from './get-playback-access'
import { getRewards } from './get-rewards'
import { grantAdReward } from './grant-ad-reward'
import { listPointHistory } from './list-point-history'
import { reportWatch } from './report-watch'
import { spinRoulette } from './spin-roulette'
import { unlockEpisode, type UnlockEpisodeDependencies } from './unlock-episode'

const NOW = new Date('2026-12-31T03:00:00.000Z')
const LATER = new Date('2027-01-30T00:00:00.000Z')
const SESSION = routeSessionFixture()
const REWARDS = { balance: 0 } as Rewards
const rewards = vi.fn().mockResolvedValue(REWARDS)

const STATE: RewardStateRecord = {
  balance: 130,
  earnedToday: 60,
  freeUsed: 3,
  attendance: { streakDay: 2, lastDay: '2026-12-30' },
  spunToday: true,
  adsToday: 4,
  vip: { expiresAt: LATER, willRenew: true, store: 'PLAY_STORE' },
  joinedAt: new Date('2026-12-30T03:00:00.000Z'),
  watch: { watchedSec: 1_259, homeSec: 400 },
  missionsClaimed: ['NOTIFICATIONS_ON'],
}

const EPISODE: PlaybackEpisodeRecord = {
  id: 'episode_1',
  ownerId: 'somebody',
  status: 'PUBLISHED',
  ageRating: 'ALL',
  language: 'ko',
  asset: null,
  subtitles: [],
}

beforeEach(() => {
  vi.stubEnv('REWARDS_ENABLED', 'true')
  vi.stubEnv('ADMOB_REWARDED_UNIT_ID', 'ca-app-pub-1/2747237135')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('getRewards', () => {
  it('describes a member’s wallet in the agreed shape', async () => {
    const result = await getRewards(SESSION.userId, NOW, {
      readState: vi.fn().mockResolvedValue(STATE),
    })
    expect(RewardsSchema.parse(result)).toEqual(result)
    expect(result).toMatchObject({
      balance: 130,
      earnedToday: 60,
      freeEpisodesLeft: 7,
      attendance: { streakDay: 2, claimedToday: false },
      roulette: { spunToday: true },
      ads: { isAvailable: true, watchedToday: 4 },
      vip: {
        isActive: true,
        expiresAt: LATER.toISOString(),
        willRenew: true,
        store: 'PLAY_STORE',
      },
    })
    expect(result.storeAccountToken).not.toBeNull()
    expect(
      result.missions.map((item) => [item.progress, item.isClaimed]),
    ).toEqual([
      [20, false],
      [5, false],
      [1, true],
    ])
    expect(result.boost).toEqual({
      multiplier: 2,
      endsAt: '2027-01-13T03:00:00.000Z',
    })
    expect(result.stores).toEqual({ appStore: false, playStore: false })
  })

  it('shows a guest the rules without reading anything', async () => {
    const readState = vi.fn()
    const result = await getRewards(null, NOW, { readState })
    expect(RewardsSchema.parse(result)).toEqual(result)
    expect(readState).not.toHaveBeenCalled()
    expect(result).toMatchObject({
      balance: 0,
      earnedToday: 0,
      freeEpisodesLeft: REWARD_POLICY.FREE_EPISODES,
      vip: { isActive: false, expiresAt: null, willRenew: false, store: null },
      storeAccountToken: null,
      boost: null,
    })
  })

  it('ends the new member bonus after fourteen days', async () => {
    const result = await getRewards(SESSION.userId, LATER, {
      readState: vi.fn().mockResolvedValue(STATE),
    })
    expect(result.boost).toBeNull()
  })

  it('hides ads until a unit is registered', async () => {
    vi.stubEnv('ADMOB_REWARDED_UNIT_ID', '')
    const result = await getRewards(null, NOW, { readState: vi.fn() })
    expect(result.ads.isAvailable).toBe(false)
  })

  it('never promises less than zero free episodes', async () => {
    const result = await getRewards(SESSION.userId, NOW, {
      readState: vi.fn().mockResolvedValue({ ...STATE, freeUsed: 99 }),
    })
    expect(result.freeEpisodesLeft).toBe(0)
  })
})

describe('claimAttendance and spinRoulette', () => {
  it('uses the Korean date and repeats without an error', async () => {
    const record = vi.fn().mockResolvedValueOnce(20).mockResolvedValueOnce(0)
    const evening = new Date('2026-12-31T15:30:00.000Z')
    await expect(
      claimAttendance(SESSION, evening, { record, rewards }),
    ).resolves.toEqual({ points: 20, slotIndex: null, rewards: REWARDS })
    expect(record).toHaveBeenCalledWith(SESSION.userId, '2027-01-01', evening)
    await expect(
      claimAttendance(SESSION, evening, { record, rewards }),
    ).resolves.toMatchObject({ points: 0 })
  })

  it('stops the wheel on the slot it paid for', async () => {
    const record = vi.fn().mockResolvedValue(true)
    const result = await spinRoulette(SESSION, NOW, {
      roll: () => 99,
      record,
      rewards,
    })
    const slot = ROULETTE_SLOTS[result.slotIndex ?? -1]
    expect(slot?.points).toBe(300)
    expect(result.points).toBe(300)
    expect(record).toHaveBeenCalledWith(SESSION.userId, '2026-12-31', 300)
  })

  it('does not reveal a new slot on the second spin of a day', async () => {
    await expect(
      spinRoulette(SESSION, NOW, {
        roll: () => 0,
        record: vi.fn().mockResolvedValue(false),
        rewards,
      }),
    ).resolves.toEqual({ points: 0, slotIndex: null, rewards: REWARDS })
  })
})

describe('unlockEpisode', () => {
  const input = {
    episodeId: EPISODE.id,
    session: SESSION,
    cookieHeader: null,
    now: NOW,
  }
  function dependencies(
    overrides: Partial<UnlockEpisodeDependencies> = {},
  ): UnlockEpisodeDependencies {
    return {
      view: vi.fn().mockResolvedValue({ episode: EPISODE, isManager: false }),
      access: vi.fn().mockResolvedValue({ isUnlocked: false, vipUntil: null }),
      unlock: vi.fn().mockResolvedValue({ isOpen: true, spent: 'FREE' }),
      rewards,
      ...overrides,
    }
  }

  it('spends for a member', async () => {
    const deps = dependencies()
    await expect(unlockEpisode(input, deps)).resolves.toEqual({
      isOpen: true,
      spent: 'FREE',
      rewards: REWARDS,
    })
    expect(deps.unlock).toHaveBeenCalledWith(
      SESSION.userId,
      EPISODE.id,
      '2026-12-31',
    )
  })

  it('answers normally when the points are not enough', async () => {
    const deps = dependencies({
      unlock: vi.fn().mockResolvedValue({ isOpen: false, spent: 'NONE' }),
    })
    await expect(unlockEpisode(input, deps)).resolves.toMatchObject({
      isOpen: false,
      spent: 'NONE',
    })
  })

  it.each([
    [
      'VIP',
      {
        access: vi
          .fn()
          .mockResolvedValue({ isUnlocked: false, vipUntil: LATER }),
      },
    ],
    [
      'the owner, even after losing the creator role',
      {
        view: vi.fn().mockResolvedValue({
          episode: { ...EPISODE, ownerId: SESSION.userId },
          isManager: false,
        }),
      },
    ],
    [
      'staff',
      {
        view: vi.fn().mockResolvedValue({ episode: EPISODE, isManager: true }),
      },
    ],
  ])('spends nothing for %s', async (_name, overrides) => {
    const deps = dependencies(overrides)
    await expect(unlockEpisode(input, deps)).resolves.toMatchObject({
      isOpen: true,
      spent: 'NONE',
    })
    expect(deps.unlock).not.toHaveBeenCalled()
  })

  it('spends nothing on an episode the member may not watch', async () => {
    const deps = dependencies({
      view: vi.fn().mockRejectedValue(new Error('E_SOCIAL_BLOCKED')),
    })
    await expect(unlockEpisode(input, deps)).rejects.toThrow('E_SOCIAL_BLOCKED')
    expect(deps.unlock).not.toHaveBeenCalled()
  })
})

describe('getPlaybackAccess', () => {
  const viewable = { episode: EPISODE, isManager: false }
  const found = (
    value: Partial<{ isUnlocked: boolean; vipUntil: Date | null }> = {},
  ) => ({
    find: vi
      .fn()
      .mockResolvedValue({ isUnlocked: false, vipUntil: null, ...value }),
  })

  it('previews a locked episode, also for guests', async () => {
    const locked = {
      isOpen: false,
      previewSec: 30,
      maxQuality: 720,
      canDownload: false,
    }
    await expect(
      getPlaybackAccess(viewable, 100, SESSION, NOW, found()),
    ).resolves.toEqual(locked)
    const deps = found()
    await expect(
      getPlaybackAccess(viewable, 100, null, NOW, deps),
    ).resolves.toEqual(locked)
    expect(deps.find).not.toHaveBeenCalled()
  })

  it('opens what was unlocked, without the VIP extras', async () => {
    await expect(
      getPlaybackAccess(
        viewable,
        100,
        SESSION,
        NOW,
        found({ isUnlocked: true }),
      ),
    ).resolves.toEqual({
      isOpen: true,
      previewSec: null,
      maxQuality: 720,
      canDownload: false,
    })
  })

  it('gives VIP everything until the subscription ends', async () => {
    const deps = found({ vipUntil: LATER })
    await expect(
      getPlaybackAccess(viewable, 100, SESSION, NOW, deps),
    ).resolves.toEqual({
      isOpen: true,
      previewSec: null,
      maxQuality: null,
      canDownload: true,
    })
    await expect(
      getPlaybackAccess(viewable, 100, SESSION, LATER, deps),
    ).resolves.toMatchObject({ isOpen: false, canDownload: false })
  })

  it('says nothing while the switch is off', async () => {
    vi.stubEnv('REWARDS_ENABLED', 'false')
    const deps = found()
    await expect(
      getPlaybackAccess(viewable, 100, SESSION, NOW, deps),
    ).resolves.toBeNull()
    expect(deps.find).not.toHaveBeenCalled()
  })
})

describe('grantAdReward', () => {
  const callback: AdCallback = {
    adUnit: '2747237135',
    transactionId: 'tx',
    userId: SESSION.userId,
    rewardedAt: NOW,
  }
  const granting = (
    change: Partial<AdCallback> = {},
    record = vi.fn().mockResolvedValue('GRANTED'),
  ) => ({
    verify: vi.fn().mockResolvedValue({ ...callback, ...change }),
    record,
  })

  it('pays the member named in the signed callback', async () => {
    const deps = granting()
    await expect(grantAdReward('q', NOW, deps)).resolves.toBe('GRANTED')
    expect(deps.record).toHaveBeenCalledWith(SESSION.userId, '2026-12-31', 'tx')
  })

  it.each([
    ['another ad unit', { adUnit: '1' }, 'OTHER_UNIT'],
    [
      'an old callback',
      { rewardedAt: new Date(NOW.getTime() - 2 * 60 * 60 * 1000) },
      'STALE',
    ],
    [
      'a callback from the future',
      { rewardedAt: new Date(NOW.getTime() + 60 * 60 * 1000) },
      'STALE',
    ],
    ['nobody', { userId: null }, 'NO_USER_ID'],
  ])('answers without paying for %s', async (_name, change, outcome) => {
    const deps = granting(change)
    await expect(grantAdReward('q', NOW, deps)).resolves.toBe(outcome)
    expect(deps.record).not.toHaveBeenCalled()
  })

  it.each(['DUPLICATE', 'DAILY_MAX', 'UNKNOWN_USER'])(
    'answers normally when the ledger says %s, so Google stops retrying',
    async (outcome) => {
      const deps = granting({}, vi.fn().mockResolvedValue(outcome))
      await expect(grantAdReward('q', NOW, deps)).resolves.toBe(outcome)
    },
  )
})

describe('the switch', () => {
  it.each([undefined, 'false', '1'])(
    'makes every entrance a missing page when it is %s',
    async (value) => {
      vi.stubEnv('REWARDS_ENABLED', value)
      const missing = { code: 'E_NOT_FOUND' }
      await expect(getRewards(null, NOW)).rejects.toMatchObject(missing)
      await expect(claimAttendance(SESSION, NOW)).rejects.toMatchObject(missing)
      await expect(spinRoulette(SESSION, NOW)).rejects.toMatchObject(missing)
      await expect(grantAdReward('q', NOW)).rejects.toMatchObject(missing)
      await expect(
        unlockEpisode({
          episodeId: 'episode_1',
          session: SESSION,
          cookieHeader: null,
          now: NOW,
        }),
      ).rejects.toMatchObject(missing)
    },
  )
})

describe('listPointHistory', () => {
  const page = { items: [], nextCursor: null }

  it('내 것만 읽는다', async () => {
    const read = vi.fn().mockResolvedValue(page)
    await expect(
      listPointHistory(SESSION, { limit: 20, cursor: 'c' }, { read }),
    ).resolves.toBe(page)
    expect(read).toHaveBeenCalledWith({
      userId: SESSION.userId,
      limit: 20,
      cursor: 'c',
    })
  })

  it('꺼져 있으면 없는 주소다', () => {
    vi.stubEnv('REWARDS_ENABLED', 'false')
    const read = vi.fn()
    expect(() => listPointHistory(SESSION, { limit: 20 }, { read })).toThrow(
      'E_NOT_FOUND',
    )
    expect(read).not.toHaveBeenCalled()
  })
})

describe('missions', () => {
  it('pays what the ledger granted, and nothing without an error', async () => {
    const record = vi
      .fn()
      .mockResolvedValueOnce({ status: 'GRANTED', points: 60 })
      .mockResolvedValueOnce({ status: 'NOT_YET' })
    const claim = () =>
      claimMission(SESSION, { kind: 'WATCH_30_MIN' }, NOW, { record, rewards })
    await expect(claim()).resolves.toMatchObject({ points: 60 })
    await expect(claim()).resolves.toMatchObject({ points: 0 })
    expect(record).toHaveBeenCalledWith(
      SESSION.userId,
      'WATCH_30_MIN',
      '2026-12-31',
      NOW,
    )
  })

  it.each([
    ['SERIES', true, true],
    ['FILM', true, true],
    ['COMMERCIAL', true, false],
    ['SERIES', false, false],
  ])(
    'counts a %s from home %s as drama: %s',
    async (workType, isFromHome, isHomeDrama) => {
      const add = vi.fn()
      await reportWatch(
        SESSION,
        { episodeId: 'e1', seconds: 60, isFromHome },
        NOW,
        { workTypeOf: vi.fn().mockResolvedValue(workType), add },
      )
      expect(add).toHaveBeenCalledWith(
        SESSION.userId,
        '2026-12-31',
        60,
        isHomeDrama,
        NOW,
      )
    },
  )

  it('does not count a work nobody can see', async () => {
    const add = vi.fn()
    await expect(
      reportWatch(
        SESSION,
        { episodeId: 'gone', seconds: 60, isFromHome: true },
        NOW,
        { workTypeOf: vi.fn().mockResolvedValue(null), add },
      ),
    ).rejects.toMatchObject({ code: 'E_EPISODE_NOT_FOUND' })
    expect(add).not.toHaveBeenCalled()
  })
})
