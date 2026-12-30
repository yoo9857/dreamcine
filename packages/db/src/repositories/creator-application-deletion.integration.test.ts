import type { CreateCreatorApplicationInput } from '@aidream/core'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const testUrl = process.env.DATA_INTEGRITY_TEST_DATABASE_URL

describe.skipIf(testUrl === undefined)(
  'PostgreSQL creator application deletion',
  () => {
    let repo: typeof import('../index.js')
    let db: (typeof import('../client.js'))['db']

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

    const submit = (name: string) =>
      repo.saveCreatorApplication(
        {
          displayName: name,
          email: `${name}@example.test`,
          referralSource: 'OTHER',
          portfolioUrl: 'https://example.test/film',
          pitch: '삭제 검사용으로 적은 글입니다. '.repeat(3),
          survey: { episodePrice: 'KRW_300' },
          privacyConsent: true,
        } satisfies CreateCreatorApplicationInput,
        new Date('2026-12-31T00:00:00Z'),
      )

    it('고른 지원서만 지우고 설문 집계에서도 뺀다', async () => {
      const target = await submit('target')
      const other = await submit('other')

      await repo.deleteCreatorApplication(target.id)

      const rows = await db.creatorApplication.findMany()
      expect(rows.map((row) => row.id)).toEqual([other.id])
      expect((await repo.getCreatorSurveySummary()).respondents).toBe(1)
    })

    it('설문 답만 지우면 지원 정보와 심사 상태는 남는다', async () => {
      const target = await submit('target')
      await submit('other')
      await repo.updateCreatorApplicationStatus(target.id, 'REVIEWING')
      const before = await db.creatorApplication.findUniqueOrThrow({
        where: { id: target.id },
      })

      await repo.clearCreatorApplicationSurvey(target.id)

      const after = await db.creatorApplication.findUniqueOrThrow({
        where: { id: target.id },
      })
      expect(after).toEqual({
        ...before,
        survey: null,
        updatedAt: after.updatedAt,
      })
      expect((await repo.getCreatorSurveySummary()).respondents).toBe(1)
    })

    it('없는 지원서는 E_NOT_FOUND 로 알리고 다른 행을 건드리지 않는다', async () => {
      await submit('other')
      await expect(
        repo.deleteCreatorApplication('missing'),
      ).rejects.toMatchObject({ code: 'E_NOT_FOUND' })
      await expect(
        repo.clearCreatorApplicationSurvey('missing'),
      ).rejects.toMatchObject({ code: 'E_NOT_FOUND' })
      expect(await db.creatorApplication.count()).toBe(1)
    })
  },
)
