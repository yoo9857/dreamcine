import { ReleaseVideoSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { created } from '@/src/http/response'
import { releaseVideo } from '@/src/services/episode/release-video'

export const POST = withRoute(
  async ({ session, body }) =>
    created(
      await releaseVideo(
        session,
        parseBody(ReleaseVideoSchema, body),
        new Date(),
      ),
    ),
  {
    auth: 'required',
    rateLimit: { bucket: 'releases', limit: 30, windowSec: 3600, by: 'user' },
  },
)
