import { AppleSignInSchema } from '@aidream/core'

import { sessionCookie } from '@/src/auth/session'
import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { signInWithApple } from '@/src/services/auth/sign-in-with-apple'

/** iOS 앱의 "Apple로 로그인". 성공하면 웹과 같은 세션 쿠키를 준다. */
export const POST = withRoute(
  async ({ body }) => {
    const result = await signInWithApple(parseBody(AppleSignInSchema, body))
    if (result.status === 'PROFILE_REQUIRED') {
      return { status: 200, body: result }
    }
    return {
      status: 200,
      body: { status: result.status },
      headers: {
        'set-cookie': sessionCookie(result.sessionToken, result.expires),
      },
    }
  },
  {
    auth: 'none',
    rateLimit: { bucket: 'auth-social', limit: 20, windowSec: 600, by: 'ip' },
  },
)
