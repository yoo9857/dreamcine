/**
 * 로그인·가입 뒤에 돌아갈 사이트 안쪽 경로만 통과시킨다.
 *
 * 브라우저는 `/\evil.com` 의 역슬래시를 `/` 로 읽어 다른 사이트로 보낸다.
 * `//` 만 막으면 그 경로가 남으므로 역슬래시와 제어문자를 함께 거른다.
 */
export function safeNextPath(
  value: string | null | undefined,
): string | undefined {
  if (value === null || value === undefined) return undefined
  return /^\/(?!\/)[^\\\p{Cc}]*$/u.test(value) ? value : undefined
}
