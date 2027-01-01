import { APPLE_PROVIDER, appleIssuer } from '@/src/auth/apple'
import {
  GOOGLE_PROVIDER,
  googleClientId,
  googleIosClientId,
  googleIssuer,
} from '@/src/auth/google'
import { withRoute } from '@/src/http/handler'
import { ok } from '@/src/http/response'

/**
 * 이 서버에서 켜 둔 소셜 로그인. 앱은 여기에 있는 버튼만 그린다. 그래서 공급자를
 * 켜고 끄는 데 앱 업데이트가 필요 없다. Google 의 클라이언트 ID 는 비밀이 아니며,
 * 앱이 토큰을 달라고 할 때 적는다.
 */
export const GET = withRoute(
  () =>
    Promise.resolve(
      ok({
        providers: [
          ...(appleIssuer() === null ? [] : [APPLE_PROVIDER]),
          ...(googleIssuer() === null ? [] : [GOOGLE_PROVIDER]),
        ],
        google: {
          clientId: googleClientId(),
          iosClientId: googleIosClientId(),
        },
      }),
    ),
  { auth: 'none' },
)
