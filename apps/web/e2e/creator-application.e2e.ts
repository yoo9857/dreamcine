import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'

const pitch =
  '기억을 사고파는 도시를 배경으로 한 SF 단편을 만들고 싶어요. 기억을 잃은 주인공이 자신의 과거를 찾는 이야기입니다.'
async function advance(page: Page, step: number) {
  if (step === 0) {
    await page
      .getByRole('textbox', { name: '이름 또는 활동명' })
      .fill('테스트 작가')
    await page
      .getByRole('textbox', { name: '연락받을 이메일' })
      .fill('creator@example.com')
  } else if (step === 1)
    await page.getByRole('radio', { name: '인스타그램' }).check()
  else if (step === 2)
    await page
      .getByRole('textbox', { name: '대표 작품·포트폴리오 링크' })
      .fill('https://example.com/film')
  else if (step === 3)
    await page.getByRole('textbox', { name: '추구하는 창작 방향' }).fill(pitch)
  await page.getByRole('button', { name: /^다음 단계/ }).click()
}

test('지원서 검증, 이전 단계 유지, 실패 재시도와 접수현황이 동작한다', async ({
  page,
}) => {
  let attempts = 0
  await page.route('**/api/creator-applications', async (route) => {
    attempts++
    expect(route.request().postDataJSON()).toMatchObject({
      displayName: '테스트 작가',
      email: 'creator@example.com',
      referralSource: 'INSTAGRAM',
      portfolioUrl: 'https://example.com/film',
      pitch,
      survey: {
        participation: ['PUBLISH', 'PAID_EPISODES'],
        episodePrice: 'KRW_300',
        exclusiveConditions: ['NOT_POSSIBLE'],
      },
      privacyConsent: true,
    })
    await route.fulfill({
      status: attempts === 1 ? 500 : 201,
      contentType: 'application/json',
      body: JSON.stringify(
        attempts === 1
          ? { error: { message: '다시 시도해 주세요.' } }
          : { id: 'TEST-APPLICATION' },
      ),
    })
  })
  const response = await page.goto('/creator-apply', {
    waitUntil: 'domcontentloaded',
  })
  expect(response?.status()).toBe(200)
  await page.getByRole('link', { name: '지금 지원서 작성하기' }).click()
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await expect(
    page.getByRole('textbox', { name: '이름 또는 활동명' }),
  ).toBeFocused()
  await advance(page, 0)
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await expect(
    page.getByText('알게 된 경로를 하나 선택해 주세요.'),
  ).toBeVisible()
  await advance(page, 1)
  await advance(page, 2)
  await page
    .getByRole('textbox', { name: '추구하는 창작 방향' })
    .fill('짧은 이야기')
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await expect(page.getByText(/앞뒤 공백을 제외하고 40자 이상/)).toBeVisible()
  await advance(page, 3)
  await page.getByRole('button', { name: '이전', exact: true }).click()
  await expect(
    page.getByRole('textbox', { name: '추구하는 창작 방향' }),
  ).toHaveValue(pitch)
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  const survey = page.getByRole('group', { name: '설문 (선택)' })
  await expect(survey).toBeVisible()
  await expect(
    page.getByText(
      '선택 사항입니다. 답변은 서비스 설계와 통계에만 쓰며 지원 결과에 영향을 주지 않습니다.',
    ),
  ).toBeVisible()
  await expect(survey.getByRole('group')).toHaveCount(5)
  await expect(survey.getByRole('checkbox')).toHaveCount(10)
  await expect(survey.getByRole('radio')).toHaveCount(15)
  await survey.getByRole('checkbox', { name: 'ilog에 작품 공개' }).check()
  await survey.getByRole('checkbox', { name: '유료 회차 판매 참여' }).check()
  await survey.getByRole('radio', { name: '500원' }).check()
  await survey.getByRole('radio', { name: '300원' }).check()
  await survey.getByRole('checkbox', { name: '최소 보장 금액' }).check()
  await survey.getByRole('checkbox', { name: '어떤 조건이어도 어렵다' }).check()
  await expect(
    survey.getByRole('checkbox', { name: '최소 보장 금액' }),
  ).not.toBeChecked()
  await survey.getByRole('radio', { name: '1개월' }).check()
  await survey
    .getByRole('button', { name: '받아들일 수 있는 독점 기간 선택 해제' })
    .click()
  await expect(survey.getByRole('radio', { name: '1개월' })).not.toBeChecked()
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await expect(page.getByText('6 / 6', { exact: true })).toBeVisible()
  await expect(page.getByText('5문항 중 3문항 답함')).toBeVisible()
  await page.getByRole('button', { name: '설문 답변 수정' }).click()
  await expect(survey.getByRole('radio', { name: '300원' })).toBeChecked()
  await expect(
    survey.getByRole('checkbox', { name: '유료 회차 판매 참여' }),
  ).toBeChecked()
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await page.getByRole('button', { name: '지원서 제출하기' }).click()
  expect(attempts).toBe(0)
  await page.getByRole('checkbox', { name: /개인정보 수집·이용/ }).check()
  await page.getByRole('button', { name: '지원서 제출하기' }).click()
  await expect(page.locator('#apply').getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: '지원서 제출하기' }).click()
  await expect(page.getByRole('status')).toBeFocused()
  await page
    .getByRole('navigation', { name: '크리에이터 모집 페이지' })
    .getByRole('link', { name: '접수현황' })
    .click()
  await expect(
    page
      .getByRole('region', { name: '접수현황', exact: true })
      .getByText('TEST-APPLICATION'),
  ).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(
    page
      .getByRole('region', { name: '접수현황', exact: true })
      .getByText('TEST-APPLICATION'),
  ).toBeVisible()
})

test('모집 분야에서 지원해도 유입 경로를 임의로 선택하지 않는다', async ({
  page,
}) => {
  await page.goto('/creator-apply#tracks', { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: /연출 · 감독/ }).click()
  await expect(
    page.getByRole('textbox', { name: '이름 또는 활동명' }),
  ).toBeVisible()
  await advance(page, 0)
  await expect(
    page.getByRole('heading', { name: '아이로그를 알게된 경로는 어디인가요?' }),
  ).toBeVisible()
  await expect(
    page.locator('input[name="referralSource"]:checked'),
  ).toHaveCount(0)
  await expect(page.getByRole('radio')).toHaveCount(8)
})

test('작품 링크 3개와 창작 방향·경험을 같은 지원서로 제출한다', async ({
  page,
}) => {
  let submitted: unknown
  await page.route('**/api/creator-applications', async (route) => {
    submitted = route.request().postDataJSON()
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ id: 'THREE-PORTFOLIOS' }),
    })
  })
  await page.goto('/creator-apply#apply')
  await advance(page, 0)
  await advance(page, 1)
  await page
    .getByRole('textbox', { name: '대표 작품·포트폴리오 링크' })
    .fill('https://example.com/film')
  const second = page.getByRole('textbox', { name: '작품 링크 2' })
  await second.fill('javascript:alert(1)')
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await expect(second).toBeFocused()
  await expect(second).toHaveAttribute('aria-invalid', 'true')
  await second.fill('https://vimeo.com/123')
  await page
    .getByRole('textbox', { name: '작품 링크 3' })
    .fill('https://example.com/portfolio')
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await expect(
    page.getByRole('textbox', { name: '주요 경험과 사용 도구' }),
  ).toBeVisible()
  await expect(
    page.getByRole('textbox', { name: '추가 채널 링크' }),
  ).toHaveCount(0)
  await page
    .getByRole('textbox', { name: '주요 경험과 사용 도구' })
    .fill('단편 시나리오 집필 / Premiere Pro')
  await advance(page, 3)
  await expect(page.getByText('5 / 6', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: '가격·공개 방식 설문' }),
  ).toBeVisible()
  await advance(page, 4)
  await expect(page.getByText('6 / 6', { exact: true })).toBeVisible()
  await expect(
    page.getByText('단편 시나리오 집필 / Premiere Pro', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('답하지 않음 (선택 사항)')).toBeVisible()
  await page.getByRole('button', { name: '작품 링크 수정' }).click()
  await expect(second).toHaveValue('https://vimeo.com/123')
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await page.getByRole('checkbox', { name: /개인정보 수집·이용/ }).check()
  await page.getByRole('button', { name: '지원서 제출하기' }).click()
  await expect(page.getByRole('status')).toBeVisible()
  expect(submitted).toMatchObject({
    portfolioUrl: 'https://example.com/film',
    additionalPortfolioUrls: [
      'https://vimeo.com/123',
      'https://example.com/portfolio',
    ],
    pitch,
    experience: '단편 시나리오 집필 / Premiere Pro',
  })
  expect(submitted).not.toHaveProperty('socialUrl')
  expect(submitted).not.toHaveProperty('track')
  expect(submitted).not.toHaveProperty('survey')
  expect(submitted).toHaveProperty('referralSource', 'INSTAGRAM')
})

const sizes = [
  [1920, 1080],
  [1366, 768],
  [1280, 720],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 640],
  [320, 568],
  [844, 390],
] as const
for (const [width, height] of sizes) {
  // 설문 단계만 선택지가 많아 단계 안쪽에서 세로로 스크롤한다. 페이지와 지원서 틀은 그대로다.
  test(`${String(width)}×${String(height)}에서 모든 화면과 6단계 지원서가 페이지 스크롤 없이 보인다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    const response = await page.goto('/creator-apply', {
      waitUntil: 'domcontentloaded',
    })
    expect(response?.status()).toBe(200)
    const nav = page.getByRole('navigation', { name: '크리에이터 모집 페이지' })
    await expect(nav.getByRole('link')).toHaveText([
      '홈으로',
      '우리들은?',
      '지원서 신청',
      '접수현황',
      'Q&A',
      '혜택',
    ])
    for (const label of ['우리들은?', '접수현황', 'Q&A', '혜택']) {
      await nav.getByRole('link', { name: label, exact: true }).click()
      const layout = await page
        .getByRole('region', { name: '크리에이터 모집 안내' })
        .evaluate((el) => {
          const content = Array.from(el.querySelectorAll('section')).find(
            (section) => !section.hidden,
          )
          const actions = el.lastElementChild?.getBoundingClientRect()
          return {
            contentBottom: content?.getBoundingClientRect().bottom ?? Infinity,
            actionsTop:
              getComputedStyle(el).flexDirection === 'column'
                ? (actions?.top ?? 0)
                : el.getBoundingClientRect().bottom,
            actionsBottom: actions?.bottom ?? Infinity,
            height: innerHeight,
          }
        })
      expect(
        layout.contentBottom,
        `${label}: content fits`,
      ).toBeLessThanOrEqual(layout.actionsTop + 1)
      expect(layout.actionsBottom).toBeLessThanOrEqual(layout.height)
    }
    await nav.getByRole('link', { name: '지원서 신청' }).click()
    for (let step = 0; step < 6; step++) {
      const layout = await page.locator('#apply').evaluate((form) => {
        const fields = form.querySelector('fieldset')
        const button = form
          .querySelector('button[type="submit"]')
          ?.getBoundingClientRect()
        return {
          fieldsHeight: fields?.clientHeight ?? 0,
          fieldsContent: fields?.scrollHeight ?? Infinity,
          buttonBottom: button?.bottom ?? Infinity,
          viewport: innerHeight,
          documentOverflow:
            document.documentElement.scrollHeight > innerHeight ||
            document.documentElement.scrollWidth > innerWidth,
        }
      })
      expect(
        layout.fieldsContent,
        `step ${String(step)}: no internal overflow`,
      ).toBeLessThanOrEqual(layout.fieldsHeight + 2)
      expect(layout.buttonBottom).toBeLessThanOrEqual(layout.viewport)
      expect(layout.documentOverflow).toBe(false)
      if (step === 4) {
        const survey = page.getByRole('group', { name: '설문 (선택)' })
        const box = await survey.evaluate((el) => ({
          width: el.clientWidth,
          contentWidth: el.scrollWidth,
          optionsOutside: Array.from(el.querySelectorAll('label')).filter(
            (label) => {
              const option = label.getBoundingClientRect()
              const stage = el.getBoundingClientRect()
              return option.left < stage.left || option.right > stage.right
            },
          ).length,
        }))
        expect(box.contentWidth, 'survey: no sideways overflow').toBe(box.width)
        expect(box.optionsOutside).toBe(0)
        const lastOption = survey.getByRole('radio', { name: '90% 이상' })
        await lastOption.focus()
        await expect(survey.getByText('90% 이상')).toBeInViewport({ ratio: 1 })
      }
      if (step < 5) await advance(page, step)
    }
  })
}

test('소개 화면 로딩 완료와 메뉴 전환 뒤에도 배경 영상이 계속 보인다', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const state = window as Window & { creatorWrongScreen?: boolean }
    new MutationObserver(() => {
      const title = document.getElementById('creator-call-title')
      if (
        location.hash === '#about' &&
        title &&
        title.getClientRects().length > 0 &&
        getComputedStyle(title).visibility !== 'hidden'
      )
        state.creatorWrongScreen = true
    }).observe(document, { childList: true, subtree: true, attributes: true })
  })
  const response = await page.goto('/creator-apply#about', {
    waitUntil: 'domcontentloaded',
  })
  expect(response?.status()).toBe(200)
  expect(
    await page.evaluate(
      () =>
        (window as Window & { creatorWrongScreen?: boolean })
          .creatorWrongScreen,
    ),
  ).not.toBe(true)
  const video = page.locator('video')
  const initialBounds = await video.boundingBox()
  const headerBounds = await page.locator('header').boundingBox()
  await expect(video).toHaveCount(1)
  await expect(video).toBeVisible()
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.readyState))
    .toBeGreaterThanOrEqual(2)
  await expect(
    page.getByRole('heading', { name: '새로운 도구로, 오래 남을 이야기.' }),
  ).toBeVisible()
  const originalVideo = await video.elementHandle()
  const before = await video.evaluate((el: HTMLVideoElement) => el.currentTime)
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime))
    .not.toBe(before)
  await expect(page.locator('[style*="background-image"]')).toHaveCount(0)
  await page.getByRole('link', { name: '모집 분야', exact: true }).click()
  await expect(video).toHaveCount(1)
  expect(await originalVideo?.evaluate((el) => el.isConnected)).toBe(true)
  await page.getByRole('link', { name: '지원 절차', exact: true }).click()
  await expect(video).toBeVisible()
  await page.evaluate(() => {
    window.location.hash = 'top'
  })
  await expect(
    page.getByRole('heading', { name: 'AI 영화와 드라마, 함께 만들어요.' }),
  ).toBeVisible()
  await expect(video).toHaveCount(1)
  expect(await video.boundingBox()).toEqual(initialBounds)
  expect(await page.locator('header').boundingBox()).toEqual(headerBounds)
  await expect(page.locator('[style*="background-image"]')).toHaveCount(0)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(video).toHaveCount(1)
  await expect(
    page.getByRole('heading', { name: 'AI 영화와 드라마, 함께 만들어요.' }),
  ).toBeVisible()
})

test('동작 줄이기에서는 같은 장면의 정지 배경을 보여준다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/creator-apply', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('video')).toHaveCount(0)
  await expect(page.locator('[style*="background-image"]')).toHaveCount(1)
  await expect(
    page.getByRole('heading', { name: 'AI 영화와 드라마, 함께 만들어요.' }),
  ).toBeVisible()
})

test('모바일에서는 가벼운 배경 영상만 요청한다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const videoRequests: string[] = []
  page.on('request', (request) => {
    if (
      request.url().includes('ilog-cinematic') &&
      request.url().endsWith('.mp4')
    )
      videoRequests.push(request.url())
  })
  const response = await page.goto('/creator-apply#about', {
    waitUntil: 'domcontentloaded',
  })
  expect(response?.status()).toBe(200)
  await expect
    .poll(() =>
      page.locator('video').evaluate((video: HTMLVideoElement) => ({
        ready: video.readyState >= 2,
        source: new URL(video.currentSrc).pathname,
      })),
    )
    .toEqual({
      ready: true,
      source: '/brand/creator/ilog-cinematic-mobile.mp4',
    })
  expect(videoRequests.length).toBeGreaterThan(0)
  expect(
    videoRequests.every((url) => url.includes('ilog-cinematic-mobile')),
  ).toBe(true)
})
