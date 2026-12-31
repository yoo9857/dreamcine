import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import type { CreateCreatorApplicationInput } from '@aidream/core'
import { PrismaClient } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const testUrl = process.env.DATA_INTEGRITY_TEST_DATABASE_URL
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 이 파일만 쓰는 빈 DB 를 만든다. 보관 기한 정리는 지원서만이 아니라 알림·세션까지
 * 세고 지우므로, 다른 파일과 DB 를 나눠 쓰면 동시에 돌면서 서로를 망친다.
 */
async function ownDatabase(url: string): Promise<string> {
  const own = new URL(url)
  own.pathname = '/ilog_moderation_qa_applications'
  const admin = new PrismaClient({ datasourceUrl: url })
  try {
    await admin.$executeRawUnsafe(
      'DROP DATABASE IF EXISTS ilog_moderation_qa_applications WITH (FORCE)',
    )
    await admin.$executeRawUnsafe(
      'CREATE DATABASE ilog_moderation_qa_applications',
    )
  } finally {
    await admin.$disconnect()
  }
  const windows = process.platform === 'win32'
  await promisify(execFile)(
    windows ? (process.env.ComSpec ?? 'cmd.exe') : 'pnpm',
    [
      ...(windows ? ['/d', '/s', '/c', 'pnpm'] : []),
      ...['exec', 'prisma', 'migrate', 'deploy'],
      ...['--schema', 'prisma/schema.prisma'],
    ],
    { env: { ...process.env, DATABASE_URL: own.href }, windowsHide: true },
  )
  return own.href
}

// 두 묶음 모두 지원서 표를 통째로 비우고 세므로 한 파일에서 차례대로 돈다.
describe.skipIf(testUrl === undefined)('PostgreSQL creator application', () => {
  let repo: typeof import('../index.js')
  let db: (typeof import('../client.js'))['db']

  beforeAll(async () => {
    // 격리된 DB 만 쓴다. 운영 DATABASE_URL 을 절대 재사용하지 않는다.
    if (
      testUrl === undefined ||
      new URL(testUrl).pathname !== '/ilog_moderation_qa'
    )
      throw new Error('An isolated ilog_moderation_qa database is required')
    process.env.DATABASE_URL = await ownDatabase(testUrl)
    repo = await import('../index.js')
    db = (await import('../client.js')).db
  }, 60_000)
  beforeEach(async () => {
    await db.creatorApplication.deleteMany()
  })
  afterAll(async () => {
    await db.creatorApplication.deleteMany()
    await db.$disconnect()
  })

  describe('deletion', () => {
    const submit = (name: string) =>
      repo.saveCreatorApplication(
        {
          displayName: name,
          email: `${name}@example.test`,
          referralSource: 'OTHER',
          portfolioUrl: 'https://example.test/film',
          pitch: '삭제 검사용으로 적은 글입니다. '.repeat(3),
          survey: { seasonPrice: 'KRW_4900' },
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
  })

  describe('retention', () => {
    const now = new Date('2028-03-01T04:00:00Z')
    const daysAgo = (days: number, ms = 0): Date =>
      new Date(now.getTime() - days * DAY_MS + ms)

    const submit = (name: string, at: Date) =>
      repo.saveCreatorApplication(
        {
          displayName: name,
          email: `${name}@example.test`,
          referralSource: 'OTHER',
          portfolioUrl: 'https://example.test/film',
          pitch: '보관 기간 검사용으로 적은 글입니다. '.repeat(3),
          survey: { seasonPrice: 'KRW_4900' },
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
  })
})
