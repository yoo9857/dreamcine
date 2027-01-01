import { AppleSignInSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { socialSignInReply } from '@/src/http/social-sign-in-reply'
import { signInWithApple } from '@/src/services/auth/sign-in-with-social'

/** iOS 앱의 "Apple로 로그인". 성공하면 웹과 같은 세션 쿠키를 준다. */
export const POST = withRoute(
  async ({ body }) =>
    socialSignInReply(
      await signInWithApple(parseBody(AppleSignInSchema, body)),
    ),
  {
    auth: 'none',
    rateLimit: { bucket: 'auth-social', limit: 20, windowSec: 600, by: 'ip' },
  },
)
