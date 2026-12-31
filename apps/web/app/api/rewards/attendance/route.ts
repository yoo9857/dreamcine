import { withRoute } from '@/src/http/handler'
import { ok } from '@/src/http/response'
import { claimAttendance } from '@/src/services/rewards/claim-attendance'

export const POST = withRoute(
  async ({ session }) => ok(await claimAttendance(session, new Date())),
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
