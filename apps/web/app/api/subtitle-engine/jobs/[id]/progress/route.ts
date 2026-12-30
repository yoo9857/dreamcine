import { SubtitleJobProgressSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { noContent } from '@/src/http/response'
import {
  assertSubtitleEngine,
  reportSubtitleProgress,
} from '@/src/services/subtitle/subtitle-engine'

export const POST = withRoute(
  async ({ req, params, body }) => {
    assertSubtitleEngine(req)
    await reportSubtitleProgress(
      params.id ?? '',
      parseBody(SubtitleJobProgressSchema, body),
    )
    return noContent()
  },
  { auth: 'none', csrf: false },
)
