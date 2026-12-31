import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'

// 배경 영상은 H.264 다. Playwright 가 받는 Chromium 에는 그 코덱이 없어 재생하지 못한다.
test.use({ channel: 'chrome' })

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
        seasonPrice: 'KRW_4900',
        earlyAccessConditions: ['NOT_POSSIBLE'],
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
  await page.getByRole('link', { name: '지원서 작성하기' }).click()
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
  await survey.getByRole('checkbox', { name: '완결 시즌 유료 판매' }).check()
  await survey.getByRole('radio', { name: '6,900원' }).check()
  await survey.getByRole('radio', { name: '4,900원' }).check()
  await survey.getByRole('checkbox', { name: '최소 보장 금액' }).check()
  await survey.getByRole('checkbox', { name: '어떤 조건이어도 어렵다' }).check()
  await expect(
    survey.getByRole('checkbox', { name: '최소 보장 금액' }),
  ).not.toBeChecked()
  // 하나 선택 문항은 고른 칸을 다시 누르면 비워진다. 마우스와 키보드 모두.
  await survey.getByRole('radio', { name: '1개월' }).check()
  await survey.getByRole('radio', { name: '1개월' }).click()
  await expect(survey.getByRole('radio', { name: '1개월' })).not.toBeChecked()
  await survey.getByRole('radio', { name: '70%' }).check()
  await survey.getByRole('radio', { name: '70%' }).press('Space')
  await expect(survey.getByRole('radio', { name: '70%' })).not.toBeChecked()
  await expect(survey.getByRole('button')).toHaveCount(0)
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await expect(page.getByText('6 / 6', { exact: true })).toBeVisible()
  await expect(page.getByText('5문항 중 3문항 답함')).toBeVisible()
  await page.getByRole('button', { name: '설문 답변 수정' }).click()
  await expect(survey.getByRole('radio', { name: '4,900원' })).toBeChecked()
  await expect(
    survey.getByRole('checkbox', { name: '완결 시즌 유료 판매' }),
  ).toBeChecked()
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  await page.getByRole('button', { name: '지원서 제출하기' }).click()
  expect(attempts).toBe(0)
  await page.getByRole('checkbox', { name: /개인정보 수집·이용/ }).check()
  await page.getByRole('button', { name: '지원서 제출하기' }).click()
  await expect(page.locator('#apply').getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: '지원서 제출하기' }).click()
  const done = page.getByRole('status')
  await expect(done).toBeFocused()
  await expect(done.getByText('TEST-APPLICATION')).toBeVisible()
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await done.getByRole('button', { name: '복사' }).click()
  await expect(done.getByText('접수 번호를 복사했어요.')).toBeVisible()
  await expect(done.getByRole('button', { name: '복사됨' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'TEST-APPLICATION',
  )
  await expect(done.getByRole('link', { name: '첫 화면으로' })).toBeVisible()
  await done.getByRole('link', { name: '접수현황 보기' }).click()
  await expect(
    page
      .getByRole('region', { name: '내 지원서 접수현황', exact: true })
      .getByText('TEST-APPLICATION'),
  ).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(
    page
      .getByRole('region', { name: '내 지원서 접수현황', exact: true })
      .getByText('TEST-APPLICATION'),
  ).toBeVisible()
})

test('오류가 난 칸을 바르게 고치면 그 칸의 오류만 바로 사라진다', async ({
  page,
}) => {
  await page.goto('/creator-apply#apply', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /^다음 단계/ }).click()
  const name = page.getByRole('textbox', { name: '이름 또는 활동명' })
  const nameError = page.getByText('이름은 2자 이상 입력해 주세요.')
  const emailError = page.getByText('이메일 주소를 정확히 입력해 주세요.')
  await expect(nameError).toBeVisible()
  await expect(emailError).toBeVisible()
  await name.fill('테')
  await expect(nameError).toBeVisible()
  await name.fill('테스트 작가')
  await expect(nameError).toBeHidden()
  await expect(name).toHaveAttribute('aria-invalid', 'false')
  await expect(emailError).toBeVisible()
})

test('첫 화면에서 지원해도 유입 경로를 임의로 선택하지 않는다', async ({
  page,
}) => {
  await page.goto('/creator-apply', { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: '지원서 작성하기' }).click()
  await expect(
    page.getByRole('textbox', { name: '이름 또는 활동명' }),
  ).toBeVisible()
  await advance(page, 0)
  await expect(
    page.getByRole('heading', { name: 'ilog를 어디서 알게 됐나요?' }),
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
  test(`${String(width)}×${String(height)}에서 작품 조건과 Q&A의 설명을 펼쳐 끝까지 읽을 수 있다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/creator-apply#benefits', {
      waitUntil: 'domcontentloaded',
    })
    const nav = page.getByRole('navigation', { name: '크리에이터 모집 페이지' })
    const guide = page.getByRole('region', { name: '크리에이터 모집 안내' })
    const read = async (title: string, answer: string) => {
      await guide.getByRole('button', { name: title }).click()
      const text = guide.getByText(answer)
      await text.scrollIntoViewIfNeeded()
      await expect(text).toBeInViewport({ ratio: 0.95 })
    }
    await read('작품의 권리는 그대로 작가님께', '저작권을 넘겨받지 않습니다')
    await read('유튜브에 올린 작품도 괜찮습니다', '따로 계약한 작품에만')
    await read('지금은 수익 정산이 없습니다', '동의한 작품에만 적용합니다')
    await expect(
      guide.getByText('함께 제작하는 프로젝트는 조건이 다릅니다'),
    ).toBeVisible()
    await nav.getByRole('link', { name: 'Q&A', exact: true }).click()
    await guide.getByRole('button', { name: '작품과 권리' }).click()
    await read('AI로 만든 작품도 저작권이 있나요?', '사람이 창작에 기여한 부분')
  })
}

/** 가로 넘침, 페이지 세로 넘침, 화면 안쪽에 따로 스크롤되는 영역의 수. */
function overflow(page: Page) {
  return page.evaluate(() => ({
    sideways: document.documentElement.scrollWidth - innerWidth,
    page: document.documentElement.scrollHeight - innerHeight,
    inner: Array.from(
      document.querySelectorAll('#creator-application-page *'),
    ).filter((element) => {
      const style = getComputedStyle(element)
      return (
        /auto|scroll/u.test(style.overflowY) &&
        element.clientHeight > 40 &&
        element.scrollHeight > element.clientHeight + 4 &&
        !element.closest('[hidden]')
      )
    }).length,
  }))
}
for (const [width, height] of sizes) {
  // 넓고 높은 화면은 왼쪽·오른쪽 2단이 한 화면에 담긴다. 그보다 작으면 한 단으로 쌓여
  // 페이지가 스크롤하고, 주 버튼은 아래 고정 막대에 남는다.
  const fitsOneScreen = width >= 1200 && height >= 640
  test(`${String(width)}×${String(height)}에서 모든 화면이 가로로 넘치지 않고 주 버튼이 늘 보인다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    const response = await page.goto('/creator-apply', {
      waitUntil: 'domcontentloaded',
    })
    expect(response?.status()).toBe(200)
    const check = async (name: string) => {
      const size = await overflow(page)
      expect(
        size.sideways,
        `${name}: no sideways overflow`,
      ).toBeLessThanOrEqual(0)
      expect(size.inner, `${name}: no inner scroll area`).toBe(0)
      if (fitsOneScreen)
        expect(size.page, `${name}: fits one screen`).toBeLessThanOrEqual(0)
    }
    // 한 가지는 한 자리에: 홈은 로고 하나, 메뉴는 한 줄.
    await expect(page.getByRole('link', { name: 'ilog 홈' })).toHaveCount(1)
    await expect(page.getByRole('link', { name: /홈으로/ })).toHaveCount(0)
    await expect(page.getByRole('navigation')).toHaveCount(1)
    const nav = page.getByRole('navigation', { name: '크리에이터 모집 페이지' })
    await expect(nav.getByRole('link')).toHaveText([
      '우리들은?',
      '지원 절차',
      '혜택',
      'Q&A',
      '접수현황',
    ])
    await expect(
      page.getByRole('link', { name: '지원서 작성하기' }),
    ).toBeInViewport({ ratio: 1 })
    await check('첫 화면')
    const guide = page.getByRole('region', { name: '크리에이터 모집 안내' })
    const places: number[] = []
    for (const label of ['우리들은?', '지원 절차', '혜택', 'Q&A', '접수현황']) {
      const link = nav.getByRole('link', { name: label, exact: true })
      await link.click()
      await expect(link).toHaveAttribute('aria-current', 'page')
      const action = guide.getByRole('link', {
        name: '지원서 작성하기',
        exact: true,
      })
      await expect(action).toBeInViewport({ ratio: 1 })
      places.push((await action.boundingBox())?.y ?? Number.NaN)
      await check(label)
    }
    // 안내 화면의 지원 버튼은 화면마다 같은 자리에 있다.
    expect(new Set(places.map((y) => Math.round(y))).size).toBe(1)
    await page.getByRole('link', { name: '지원하기', exact: true }).click()
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await expect(
      page.getByRole('link', { name: /^(안내로 돌아가기|닫기)$/ }),
    ).toBeVisible()
    for (let step = 0; step < 6; step++) {
      await expect(
        page.getByText(`${String(step + 1)} / 6`, { exact: true }),
      ).toBeVisible()
      await expect(
        page.locator('#apply').getByRole('button', { name: /다음 단계|제출/ }),
      ).toBeInViewport({ ratio: 1 })
      await check(`step ${String(step)}`)
      if (step === 4) {
        const survey = page.getByRole('group', { name: '설문 (선택)' })
        const outside = await survey.evaluate(
          (el) =>
            Array.from(el.querySelectorAll('label')).filter((label) => {
              const option = label.getBoundingClientRect()
              return option.left < 0 || option.right > innerWidth
            }).length,
        )
        expect(outside, 'survey: every option is on screen').toBe(0)
        // 마지막 선택지까지 키보드로 닿고, 고정 막대에 가려지지 않는다.
        const lastOption = survey.getByRole('radio', { name: '90% 이상' })
        await lastOption.focus()
        await expect(lastOption).toBeInViewport({ ratio: 1 })
        expect(
          await lastOption.evaluate((input) => {
            const box = input.getBoundingClientRect()
            return (
              document.elementFromPoint(
                box.x + box.width / 2,
                box.y + box.height / 2,
              ) === input
            )
          }),
          'survey: last option is not covered',
        ).toBe(true)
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
  await page.getByRole('link', { name: '혜택', exact: true }).click()
  await expect(video).toHaveCount(1)
  expect(await originalVideo?.evaluate((el) => el.isConnected)).toBe(true)
  await page.getByRole('link', { name: '지원 절차', exact: true }).click()
  await expect(video).toBeVisible()
  await page.evaluate(() => {
    window.location.hash = 'top'
  })
  await expect(
    page.getByRole('heading', { name: '누구나 만드는 AI 영화와 드라마.' }),
  ).toBeVisible()
  await expect(video).toHaveCount(1)
  expect(await video.boundingBox()).toEqual(initialBounds)
  expect(await page.locator('header').boundingBox()).toEqual(headerBounds)
  await expect(page.locator('[style*="background-image"]')).toHaveCount(0)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(video).toHaveCount(1)
  await expect(
    page.getByRole('heading', { name: '누구나 만드는 AI 영화와 드라마.' }),
  ).toBeVisible()
})

test('동작 줄이기에서는 같은 장면의 정지 배경을 보여준다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/creator-apply', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('video')).toHaveCount(0)
  await expect(page.locator('[style*="background-image"]')).toHaveCount(1)
  await expect(
    page.getByRole('heading', { name: '누구나 만드는 AI 영화와 드라마.' }),
  ).toBeVisible()
})

test('모바일 지원서에서는 영상 멈춤 버튼이 입력칸에 겹치지 않는다', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/creator-apply', { waitUntil: 'domcontentloaded' })
  const pause = page.getByRole('button', { name: /^배경 영상/ })
  await expect(pause).toBeVisible()
  await page.getByRole('link', { name: '지원서 작성하기' }).click()
  await expect(
    page.getByRole('textbox', { name: '이름 또는 활동명' }),
  ).toBeVisible()
  await expect(pause).toBeHidden()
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
