import { createUser, setUserEmailVerified } from '@aidream/db'
import { expect, test as base, type Locator } from '@playwright/test'

/**
 * 앱은 레이트리밋 신원으로 `X-Forwarded-For` 의 첫 값을 쓴다.
 * (07_AUTH_SECURITY.md §8 — 계약이다.)
 *
 * E2E 는 전부 같은 호스트에서 오므로 신원이 하나로 뭉친다. 그러면
 * `/api/auth/*` 의 10회/10분 한도를 스위트 전체가 나눠 쓰게 되고, 재시도가
 * 한 번만 걸려도 한도를 넘겨 **관계없는 테스트가 429 로 무너진다.** 실제로
 * 그렇게 무너졌다 — 진짜 원인(로그인 불능)이 가입 실패로 위장돼 보였다.
 *
 * 테스트마다 다른 IP 를 주어 "서로 다른 사용자" 를 정직하게 흉내낸다.
 * 프로덕션에서는 Caddy 가 XFF 를 덮어쓰므로 클라이언트가 이 값을 위조할 수
 * 없다 (OBS-006). 한도 자체는 전용 테스트가 따로 검증한다.
 */
function testIp(testId: string): string {
  let hash = 0
  for (const character of testId) {
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 0xff_ff_ff
  }
  const second = (hash >> 16) & 0xff
  const third = (hash >> 8) & 0xff
  const fourth = hash & 0xff
  // 10.0.0.0/8 사설 대역. 실제 트래픽과 섞일 수 없다.
  return `10.${String(second)}.${String(third)}.${String(fourth || 1)}`
}

/** 레이트리밋 한도 자체를 검증하는 테스트가 쓰는 전용 IP. */
export const RATE_LIMIT_TEST_IP = '10.255.255.254'

export const test = base.extend({
  // 첫 인자는 반드시 구조분해 패턴이어야 한다 — Playwright 가 소스를 파싱해
  // 픽스처 의존성을 알아내기 때문이다. 쓰는 의존성이 없으므로 빈 패턴을 둔다.
  // eslint-disable-next-line no-empty-pattern
  extraHTTPHeaders: async ({}, use, testInfo) => {
    await use({ 'x-forwarded-for': testIp(testInfo.testId) })
  },
})

/**
 * 로그인할 수 있는 회원. 메일을 인증하지 않은 회원의 세션은 서버가 지우므로
 * (07_AUTH_SECURITY.md §1) `createUser` 만으로는 모든 요청이 401 이 된다.
 */
export async function createMember(
  data: Parameters<typeof createUser>[0],
): ReturnType<typeof createUser> {
  const user = await createUser(data)
  await setUserEmailVerified(user.id, new Date())
  return user
}

export { expect } from '@playwright/test'

/**
 * 화면이 이 요소를 이어받을 때까지 기다린다. 그전에 넣은 파일이나 누른 클릭은
 * 받을 처리기가 없어 사라진다 — 느린 기계에서만 가끔 실패하는 검사가 된다.
 */
export async function untilReady(target: Locator): Promise<void> {
  await expect
    .poll(() =>
      target.evaluate((element) =>
        Object.keys(element).some((key) => key.startsWith('__reactProps$')),
      ),
    )
    .toBe(true)
}
