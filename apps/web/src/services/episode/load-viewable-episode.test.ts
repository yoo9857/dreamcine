import type { PlaybackEpisodeRecord } from '@aidream/db'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createAgeVerificationCookie } from '@/src/lib/age-verification'
import { routeSessionFixture } from '@/src/test-support/session-fixtures'

import {
  loadViewableEpisode,
  type ViewEpisodeInput,
} from './load-viewable-episode'

const NOW = new Date('2026-12-31T00:00:00.000Z')
const SECRET = 'a-secret-that-is-long-enough-for-tests'
const OWNER = routeSessionFixture({ id: 'owner', role: 'CREATOR' })
const VIEWER = routeSessionFixture()
const EPISODE: PlaybackEpisodeRecord = {
  id: 'episode_1',
  ownerId: 'owner',
  status: 'PUBLISHED',
  ageRating: 'ALL',
  language: 'ko',
  asset: null,
  subtitles: [],
}

function view(
  episode: Partial<PlaybackEpisodeRecord> | null,
  input: Partial<ViewEpisodeInput> = {},
  isBlocked = false,
): ReturnType<typeof loadViewableEpisode> {
  return loadViewableEpisode(
    {
      episodeId: EPISODE.id,
      session: VIEWER,
      cookieHeader: null,
      now: NOW,
      ...input,
    },
    {
      findEpisode: vi
        .fn()
        .mockResolvedValue(
          episode === null ? null : { ...EPISODE, ...episode },
        ),
      hasBlock: vi.fn().mockResolvedValue(isBlocked),
    },
  )
}

beforeEach(() => {
  vi.stubEnv('AUTH_SECRET', SECRET)
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('loadViewableEpisode', () => {
  it('lets anyone watch a public episode', async () => {
    await expect(view({}, { session: null })).resolves.toMatchObject({
      isManager: false,
    })
  })

  it('keeps drafts to the people who manage them', async () => {
    await expect(view({ status: 'DRAFT' })).rejects.toMatchObject({
      code: 'E_EPISODE_NOT_PUBLISHED',
    })
    await expect(
      view({ status: 'DRAFT' }, { session: OWNER }),
    ).resolves.toMatchObject({ isManager: true })
  })

  it('refuses a missing episode and a blocked viewer', async () => {
    await expect(view(null)).rejects.toMatchObject({
      code: 'E_EPISODE_NOT_FOUND',
    })
    await expect(view({}, {}, true)).rejects.toMatchObject({
      code: 'E_SOCIAL_BLOCKED',
    })
  })

  it('asks for the age check of this very episode', async () => {
    const cookie = (episodeId: string): string =>
      createAgeVerificationCookie({
        claim: {
          episodeId,
          ageRating: 'A15',
          expiresAt: NOW.getTime() / 1000 + 60,
        },
        secret: SECRET,
        secure: false,
      }).split(';')[0] ?? ''
    await expect(view({ ageRating: 'A15' })).rejects.toMatchObject({
      code: 'E_PERM_AGE_RESTRICTED',
    })
    await expect(
      view({ ageRating: 'A15' }, { cookieHeader: cookie('another') }),
    ).rejects.toMatchObject({ code: 'E_PERM_AGE_RESTRICTED' })
    await expect(
      view({ ageRating: 'A15' }, { cookieHeader: cookie(EPISODE.id) }),
    ).resolves.toMatchObject({ episode: { id: EPISODE.id } })
  })
})
