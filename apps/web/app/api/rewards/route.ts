import { withRoute } from '@/src/http/handler'
import { ok } from '@/src/http/response'
import { getRewards } from '@/src/services/rewards/get-rewards'

export const GET = withRoute(
  async ({ session }) =>
    ok(await getRewards(session?.userId ?? null, new Date())),
  {
    auth: 'optional',
    rateLimit: { bucket: 'rewards', limit: 120, windowSec: 60, by: 'user' },
  },
)
