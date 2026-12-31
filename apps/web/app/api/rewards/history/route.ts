import { PointHistoryQuerySchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { paginated } from '@/src/http/response'
import { listPointHistory } from '@/src/services/rewards/list-point-history'

export const GET = withRoute(
  async ({ query, session }) => {
    const page = await listPointHistory(
      session,
      PointHistoryQuerySchema.parse(Object.fromEntries(query)),
    )
    return paginated(page.items, page.nextCursor)
  },
  {
    auth: 'required',
    rateLimit: {
      bucket: 'rewards-history',
      limit: 120,
      windowSec: 60,
      by: 'user',
    },
  },
)
