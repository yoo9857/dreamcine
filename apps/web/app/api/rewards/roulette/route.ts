import { withRoute } from '@/src/http/handler'
import { ok } from '@/src/http/response'
import { spinRoulette } from '@/src/services/rewards/spin-roulette'

export const POST = withRoute(
  async ({ session }) => ok(await spinRoulette(session, new Date())),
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
