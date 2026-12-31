import type { CreateCreatorApplicationInput } from '@aidream/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const upsert = vi.hoisted(() => vi.fn())
vi.mock('../client.js', () => ({
  db: { creatorApplication: { upsert } },
}))

import {
  CREATOR_APPLICATION_ROUND,
  saveCreatorApplication,
} from './creator-application.repo.js'

const now = new Date('2026-12-30T03:00:00.000Z')
const input = {
  displayName: '김로그',
  email: 'creator@example.com',
  referralSource: 'INSTAGRAM',
  portfolioUrl: 'https://example.com/portfolio',
  pitch:
    '기억을 사고파는 도시에서 자신의 마지막 기억을 지키려는 인물의 이야기를 만들고 싶습니다.',
  privacyConsent: true,
} satisfies CreateCreatorApplicationInput

interface UpsertArgs {
  where: unknown
  create: Record<string, unknown>
  update: Record<string, unknown>
}

function lastUpsert(): UpsertArgs {
  const call = upsert.mock.calls.at(-1) as [UpsertArgs] | undefined
  if (call === undefined) throw new Error('upsert was not called')
  return call[0]
}

describe('saveCreatorApplication', () => {
  beforeEach(() => {
    upsert.mockReset().mockResolvedValue({ id: 'application_1' })
  })

  it('설문 답을 새 지원서와 같은 이메일·모집의 재제출에 함께 저장한다', async () => {
    const survey = {
      participation: ['PUBLISH', 'PAID_EPISODES'],
      seasonPrice: 'KRW_4900',
      earlyAccessPeriod: 'NONE',
    } satisfies CreateCreatorApplicationInput['survey']

    await saveCreatorApplication({ ...input, survey }, now)

    const args = lastUpsert()
    expect(args.where).toEqual({
      email_round: { email: input.email, round: CREATOR_APPLICATION_ROUND },
    })
    expect(args.create).toMatchObject({
      survey,
      referralSource: 'INSTAGRAM',
      round: CREATOR_APPLICATION_ROUND,
      privacyConsentAt: now,
    })
    expect(args.update).toMatchObject({ survey, status: 'SUBMITTED' })
  })

  it('설문 없이 제출하면 survey 컬럼을 건드리지 않아 이전 답이 남는다', async () => {
    await saveCreatorApplication(input, now)

    const args = lastUpsert()
    expect(args.create).not.toHaveProperty('survey')
    expect(args.update).not.toHaveProperty('survey')
    expect(args.update).toMatchObject({
      displayName: input.displayName,
      pitch: input.pitch,
      status: 'SUBMITTED',
    })
  })
})
