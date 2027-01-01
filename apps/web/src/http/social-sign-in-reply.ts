import { sessionCookie } from '@/src/auth/session'
import type { SocialSignInResult } from '@/src/services/auth/sign-in-with-social'

import type { RouteResult } from './handler'

/** 로그인됐으면 웹과 같은 세션 쿠키를 준다. 세션 값은 본문에 싣지 않는다. */
export function socialSignInReply(result: SocialSignInResult): RouteResult {
  if (result.status === 'PROFILE_REQUIRED') return { status: 200, body: result }
  return {
    status: 200,
    body: { status: result.status },
    headers: {
      'set-cookie': sessionCookie(result.sessionToken, result.expires),
    },
  }
}
