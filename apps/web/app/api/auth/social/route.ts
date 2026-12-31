import { APPLE_PROVIDER, appleIssuer } from '@/src/auth/apple'
import { withRoute } from '@/src/http/handler'
import { ok } from '@/src/http/response'

/**
 * 이 서버에서 켜 둔 소셜 로그인. 앱은 여기에 있는 버튼만 그린다. 그래서 공급자를
 * 켜고 끄는 데 앱 업데이트가 필요 없다.
 */
export const GET = withRoute(
  () =>
    Promise.resolve(
      ok({ providers: appleIssuer() === null ? [] : [APPLE_PROVIDER] }),
    ),
  { auth: 'none' },
)
