import { ReportWatchSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { noContent } from '@/src/http/response'
import { reportWatch } from '@/src/services/rewards/report-watch'

export const POST = withRoute(
  async ({ session, body }) => {
    await reportWatch(session, parseBody(ReportWatchSchema, body), new Date())
    return noContent()
  },
  {
    auth: 'required',
    rateLimit: {
      bucket: 'rewards-watch',
      limit: 12,
      windowSec: 60,
      by: 'user',
    },
  },
)
