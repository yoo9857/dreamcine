import { ClaimSubtitleJobSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { ok } from '@/src/http/response'
import {
  assertSubtitleEngine,
  claimNextSubtitleJob,
} from '@/src/services/subtitle/subtitle-engine'

// 엔진은 브라우저가 아니라 Origin 이 없다. 쿠키를 쓰지 않으므로 CSRF 대상도 아니다.
export const POST = withRoute(
  async ({ req, body }) => {
    assertSubtitleEngine(req)
    return ok(
      await claimNextSubtitleJob(parseBody(ClaimSubtitleJobSchema, body)),
    )
  },
  { auth: 'none', csrf: false },
)
