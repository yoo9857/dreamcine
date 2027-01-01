import { RegisterPlayMembershipSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { ok } from '@/src/http/response'
import { logRejection } from '@/src/lib/log-rejection'
import { registerPlayMembership } from '@/src/services/membership/register-play-membership'

export const POST = withRoute(
  async ({ session, body }) => {
    const input = parseBody(RegisterPlayMembershipSchema, body)
    return ok(
      await logRejection('play store purchase rejected', () =>
        registerPlayMembership(session, input, new Date()),
      ),
    )
  },
  {
    auth: 'required',
    rateLimit: {
      bucket: 'membership-google',
      limit: 30,
      windowSec: 600,
      by: 'user',
    },
  },
)
