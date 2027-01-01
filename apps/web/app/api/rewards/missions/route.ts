import { ClaimMissionSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { ok } from '@/src/http/response'
import { claimMission } from '@/src/services/rewards/claim-mission'

export const POST = withRoute(
  async ({ session, body }) =>
    ok(
      await claimMission(
        session,
        parseBody(ClaimMissionSchema, body),
        new Date(),
      ),
    ),
  {
    auth: 'required',
    rateLimit: {
      bucket: 'rewards-claim',
      limit: 20,
      windowSec: 60,
      by: 'user',
    },
  },
)
