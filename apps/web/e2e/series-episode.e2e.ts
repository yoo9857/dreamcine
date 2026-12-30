import { randomUUID } from 'node:crypto'

import { checkEpisodeTransition } from '@aidream/core'
import {
  createAsset,
  createAuthSession,
  createUploadSession,
  createUser,
  deleteAuthSession,
  disconnectDb,
  findUserByEmail,
  listScheduledEpisodesDue,
  setUserEmailVerified,
  transitionEpisode,
  updateAssetStatus,
} from '@aidream/db'
import type { BrowserContext, Locator, Page } from '@playwright/test'

import { expect, test } from './fixtures'

const appUrl = process.env.APP_URL ?? 'http://127.0.0.1:3000'
const CREATOR_EMAIL = 'series-episode-e2e@example.com'

async function creatorSession(
  context: BrowserContext,
): Promise<{ sessionToken: string; userId: string }> {
  const existing = await findUserByEmail(CREATOR_EMAIL)
  const user =
    existing ??
    (await createUser({
      email: CREATOR_EMAIL,
      handle: 'series_episode_e2e',
      displayName: '시리즈 E2E 크리에이터',
      role: 'CREATOR',
    }))
  await setUserEmailVerified(user.id, new Date())
  const sessionToken = randomUUID()
  await createAuthSession({
    sessionToken,
    userId: user.id,
    expires: new Date(Date.now() + 60 * 60 * 1000),
  })
  await context.addCookies([
    {
      name: 'authjs.session-token',
      value: sessionToken,
      url: appUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ])
  return { sessionToken, userId: user.id }
}

async function readyAsset(userId: string): Promise<string> {
  const uploadId = randomUUID()
  const objectKey = `originals/${userId}/${uploadId}/episode.mp4`
  await createUploadSession({
    id: uploadId,
    userId,
    fileName: 'episode.mp4',
    fileSize: 1024n,
    mimeType: 'video/mp4',
    objectKey,
    partSize: 1024,
    totalParts: 1,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  })
  const asset = await createAsset({ uploadId, originalKey: objectKey })
  await updateAssetStatus(asset.id, 'READY', { readyAt: new Date() })
  return asset.id
}

/** 스튜디오에서 올리다 만 영상을 이어서 새 시리즈의 1화로 저장한다. */
async function createSeriesAndEpisode(
  page: Page,
  userId: string,
  title: string,
): Promise<void> {
  await readyAsset(userId)
  let releases = 0
  page.on('request', (request) => {
    if (request.url().endsWith('/api/releases')) releases += 1
  })
  await page.goto('/studio')
  await page.getByRole('button', { name: '이어서 쓰기' }).first().click()
  // 옆 카드는 누를 수 없지만 찾기에는 걸린다. 지금 카드 안에서만 찾는다.
  const card = (name: string): Locator =>
    page.getByRole('region', { name, exact: true })
  const name = card('제목').getByRole('textbox', { name: '제목' })
  // 파일 이름이 제목으로 채워지면 이어 쓸 준비가 끝난 것이다.
  await expect(name).toHaveValue('episode')
  await name.fill('첫 번째 꿈')
  await card('제목').getByRole('button', { name: '다음' }).click()
  await card('AI 도구').getByRole('button', { name: 'Kling' }).click()
  await card('AI 도구').getByRole('button', { name: '다음' }).click()
  const last = card('공개')
  await last.getByRole('button', { name: '시리즈', exact: true }).click()
  // 이미 만든 시리즈가 있으면 그것이 먼저 골라져 있다.
  const another = last.getByRole('button', { name: '새 시리즈', exact: true })
  if (await another.count()) await another.click()
  await last.getByLabel('새 시리즈 이름').fill(title)
  expect(releases).toBe(0)
  await last.getByRole('button', { name: '비공개로 저장' }).click()
  await expect(
    page.getByRole('heading', { name: '비공개로 저장했어요' }),
  ).toBeVisible()
  expect(releases).toBe(1)
  await page.getByRole('link', { name: '내 작품에서 보기' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(
    page.getByRole('listitem').filter({ hasText: '1화 첫 번째 꿈' }),
  ).toBeVisible()
}

async function publishDue(now: Date): Promise<number> {
  const due = await listScheduledEpisodesDue(now, 100)
  let published = 0
  for (const record of due) {
    const verdict = checkEpisodeTransition({
      current: record.episode.status,
      next: 'PUBLISHED',
      assetStatus: record.assetStatus,
      aiDisclosure: record.episode.aiDisclosure,
      publishAt: record.episode.publishAt,
      publishedAt: record.episode.publishedAt,
      now,
      actor: { kind: 'SCHEDULER' },
    })
    if (!verdict.ok) continue
    await transitionEpisode(record.episode.id, 'PUBLISHED', verdict.patch)
    published += 1
  }
  return published
}

test.afterAll(async () => {
  await disconnectDb()
})

test('US-02 크리에이터가 시리즈를 만들고 첫 에피소드를 공개한다', async ({
  page,
  context,
}) => {
  const session = await creatorSession(context)
  try {
    await createSeriesAndEpisode(page, session.userId, `US-02 ${randomUUID()}`)
    const published = page.waitForResponse(
      (response) =>
        response.url().endsWith('/publish') &&
        response.request().method() === 'POST',
    )
    const state = page.getByRole('combobox', { name: '첫 번째 꿈 공개 상태' })
    await state.selectOption({ label: '지금 공개하기' })
    expect((await published).status()).toBe(200)
    await page.reload()
    await expect(state).toContainText('비공개로 바꾸기')
  } finally {
    await deleteAuthSession(session.sessionToken)
  }
})

test('US-08 예약 에피소드가 예정 시각에 한 번만 공개된다', async ({
  page,
  context,
}) => {
  const session = await creatorSession(context)
  try {
    await createSeriesAndEpisode(page, session.userId, `US-08 ${randomUUID()}`)
    const scheduled = page.waitForResponse(
      (response) =>
        response.url().endsWith('/publish') &&
        response.request().method() === 'POST',
    )
    const state = page.getByRole('combobox', { name: '첫 번째 꿈 공개 상태' })
    // 처음 채워진 시각은 한 시간 뒤다.
    await state.selectOption({ label: '시간 정해서 공개하기' })
    await page.getByRole('button', { name: '예약하기' }).click()
    expect((await scheduled).status()).toBe(200)
    await page.reload()
    await expect(state).toContainText('공개 예정')

    expect(await publishDue(new Date())).toBe(0)
    const later = new Date(Date.now() + 2 * 60 * 60 * 1000)
    expect(await publishDue(later)).toBe(1)
    await page.reload()
    await expect(state).toContainText('비공개로 바꾸기')
    expect(await publishDue(later)).toBe(0)
  } finally {
    await deleteAuthSession(session.sessionToken)
  }
})
