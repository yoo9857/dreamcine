import { FailSubtitleJobSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { noContent } from '@/src/http/response'
import {
  assertSubtitleEngine,
  abandonSubtitleJob,
} from '@/src/services/subtitle/subtitle-engine'

export const POST = withRoute(
  async ({ req, params, body }) => {
    assertSubtitleEngine(req)
    await abandonSubtitleJob(
      params.id ?? '',
      parseBody(FailSubtitleJobSchema, body),
    )
    return noContent()
  },
  { auth: 'none', csrf: false },
)
