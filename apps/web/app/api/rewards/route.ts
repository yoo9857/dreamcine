import { withRoute } from '@/src/http/handler'
import { ok } from '@/src/http/response'
import { recheckPlayMembership } from '@/src/services/membership/recheck-play-membership'
import { getRewards } from '@/src/services/rewards/get-rewards'

export const GET = withRoute(
  async ({ session }) => {
    const now = new Date()
    if (session !== null) await recheckPlayMembership(session.userId, now)
    return ok(await getRewards(session?.userId ?? null, now))
  },
  {
    auth: 'optional',
    rateLimit: { bucket: 'rewards', limit: 120, windowSec: 60, by: 'user' },
  },
)
