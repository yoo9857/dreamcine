import { GoogleSignInSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { socialSignInReply } from '@/src/http/social-sign-in-reply'
import { signInWithGoogle } from '@/src/services/auth/sign-in-with-social'

/** 앱의 "Google로 계속하기". 성공하면 웹과 같은 세션 쿠키를 준다. */
export const POST = withRoute(
  async ({ body }) =>
    socialSignInReply(
      await signInWithGoogle(parseBody(GoogleSignInSchema, body)),
    ),
  {
    auth: 'none',
    rateLimit: { bucket: 'auth-social', limit: 20, windowSec: 600, by: 'ip' },
  },
)
