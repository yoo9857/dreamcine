import { RegisterAppleMembershipSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { ok } from '@/src/http/response'
import { logRejection } from '@/src/lib/log-rejection'
import { registerAppleMembership } from '@/src/services/membership/register-apple-membership'

export const POST = withRoute(
  async ({ session, body }) => {
    const input = parseBody(RegisterAppleMembershipSchema, body)
    return ok(
      await logRejection('app store purchase rejected', () =>
        registerAppleMembership(session, input, new Date()),
      ),
    )
  },
  {
    auth: 'required',
    rateLimit: {
      bucket: 'membership-apple',
      limit: 30,
      windowSec: 600,
      by: 'user',
    },
  },
)
