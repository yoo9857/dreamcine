import type { CreateCreatorApplicationInput } from '@aidream/core'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const testUrl = process.env.DATA_INTEGRITY_TEST_DATABASE_URL
const DAY_MS = 24 * 60 * 60 * 1000

describe.skipIf(testUrl === undefined)(
  'PostgreSQL creator application retention',
  () => {
    let repo: typeof import('../index.js')
    let db: (typeof import('../client.js'))['db']
    const now = new Date('2028-03-01T04:00:00Z')
    const daysAgo = (days: number, ms = 0): Date =>
      new Date(now.getTime() - days * DAY_MS + ms)

    beforeAll(async () => {
      // 격리된 DB 만 쓴다. 운영 DATABASE_URL 을 절대 재사용하지 않는다.
      if (
        testUrl === undefined ||
        new URL(testUrl).pathname !== '/ilog_moderation_qa'
      )
        throw new Error('An isolated ilog_moderation_qa database is required')
      process.env.DATABASE_URL = testUrl
      repo = await import('../index.js')
      db = (await import('../client.js')).db
    })
    beforeEach(async () => {
      await db.creatorApplication.deleteMany()
    })
    afterAll(async () => {
      await db.creatorApplication.deleteMany()
      await db.$disconnect()
    })

    const submit = (name: string, at: Date) =>
      repo.saveCreatorApplication(
        {
          displayName: name,
          email: `${name}@example.test`,
          referralSource: 'OTHER',
          portfolioUrl: 'https://example.test/film',
          pitch: '보관 기간 검사용으로 적은 글입니다. '.repeat(3),
          survey: { episodePrice: 'KRW_300' },
          privacyConsent: true,
        } satisfies CreateCreatorApplicationInput,
        at,
      )
    const names = async (): Promise<string[]> =>
      (
        await db.creatorApplication.findMany({
          orderBy: { displayName: 'asc' },
          select: { displayName: true },
        })
      ).map((row) => row.displayName)

    it('기한이 지난 지원서만 설문 답과 함께 지우고 경계는 남긴다', async () => {
      await submit('expired', daysAgo(366, -1))
      await submit('exactly', daysAgo(366))
      await submit('oneyear', daysAgo(365))
      await submit('recent', daysAgo(1))

      await expect(
        repo.purgeExpiredData({ now, dryRun: true, limit: 1000 }),
      ).resolves.toEqual({ candidates: 1, deleted: 0 })
      expect(await names()).toHaveLength(4)

      await expect(
        repo.purgeExpiredData({ now, dryRun: false, limit: 1000 }),
      ).resolves.toEqual({ candidates: 1, deleted: 1 })
      expect(await names()).toEqual(['exactly', 'oneyear', 'recent'])
    })

    it('다시 제출하면 그날부터 새로 세고, 검토 상태를 바꿔도 기한이 늘지 않는다', async () => {
      await submit('again', daysAgo(400))
      await submit('again', daysAgo(10))
      const reviewed = await submit('reviewed', daysAgo(400))
      await repo.updateCreatorApplicationStatus(reviewed.id, 'REVIEWING')

      await repo.purgeExpiredData({ now, dryRun: false, limit: 1000 })
      expect(await names()).toEqual(['again'])
    })

    it('한 번에 지우는 수는 상한을 넘지 않는다', async () => {
      await submit('old1', daysAgo(500))
      await submit('old2', daysAgo(500))
      await submit('old3', daysAgo(500))

      await expect(
        repo.purgeExpiredData({ now, dryRun: false, limit: 2 }),
      ).resolves.toEqual({ candidates: 3, deleted: 2 })
      expect(await names()).toHaveLength(1)
    })
  },
)
