import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const findMany = vi.hoisted(() => vi.fn())
const update = vi.hoisted(() => vi.fn())
vi.mock('../client.js', () => ({
  db: { creatorApplication: { findMany, update } },
}))

import {
  getCreatorSurveySummary,
  listCreatorApplicationsForAdmin,
  updateCreatorApplicationStatus,
} from './admin-operations.repo.js'
import { CREATOR_APPLICATION_ROUND } from './creator-application.repo.js'

function row(id: string, survey: unknown) {
  return {
    id,
    displayName: '김로그',
    email: `${id}@example.com`,
    track: null,
    referralSource: 'NAVER',
    portfolioUrl: 'https://example.com/portfolio',
    additionalPortfolioUrls: [],
    socialUrl: null,
    experience: null,
    pitch: '기억을 사고파는 도시의 이야기',
    survey,
    round: CREATOR_APPLICATION_ROUND,
    status: 'SUBMITTED',
    createdAt: new Date('2026-12-30T03:00:00.000Z'),
    updatedAt: new Date('2026-12-30T03:00:00.000Z'),
  }
}

describe('관리자 지원서의 설문', () => {
  beforeEach(() => {
    findMany.mockReset()
    update.mockReset()
  })

  it('목록은 저장된 설문을 검증해 돌려주고, 없거나 어긋난 값은 null 로 둔다', async () => {
    findMany.mockResolvedValue([
      row('a', { episodePrice: 'KRW_500', participation: ['CONTEST'] }),
      row('b', null),
      row('c', { episodePrice: 'KRW_900' }),
    ])

    const page = await listCreatorApplicationsForAdmin({ limit: 15 })

    expect(page.items.map((item) => item.survey)).toEqual([
      { participation: ['CONTEST'], episodePrice: 'KRW_500' },
      null,
      null,
    ])
    expect(page.nextCursor).toBeNull()
  })

  it('심사 상태를 바꾼 결과에도 검증한 설문을 담는다', async () => {
    update.mockResolvedValue(row('a', { revenueShare: 'SHARE_70' }))

    await expect(
      updateCreatorApplicationStatus('a', 'REVIEWING'),
    ).resolves.toMatchObject({ id: 'a', survey: { revenueShare: 'SHARE_70' } })
    expect(update).toHaveBeenCalledWith({
      where: { id: 'a' },
      data: { status: 'REVIEWING' },
    })
  })

  it('현재 모집에서 설문이 있는 지원서만 읽어 문항별로 센다', async () => {
    findMany.mockResolvedValue([
      { survey: { episodePrice: 'KRW_300', participation: ['PUBLISH'] } },
      { survey: { episodePrice: 'KRW_300', exclusivePeriod: 'NONE' } },
      { survey: { episodePrice: 'KRW_900' } },
      { survey: {} },
    ])

    const summary = await getCreatorSurveySummary()

    expect(findMany).toHaveBeenCalledWith({
      where: {
        round: CREATOR_APPLICATION_ROUND,
        survey: { not: Prisma.DbNull },
      },
      select: { survey: true },
    })
    expect(summary.respondents).toBe(2)
    expect(summary.questions.episodePrice).toMatchObject({
      answered: 2,
      counts: { KRW_300: 2, KRW_100: 0 },
    })
    expect(summary.questions.participation.counts.PUBLISH).toBe(1)
    expect(summary.questions.revenueShare.answered).toBe(0)
  })
})
