import { z } from 'zod'

import { withRoute } from '@/src/http/handler'
import { parseQuery } from '@/src/http/parse'
import { ok } from '@/src/http/response'
import { findFreeHandle } from '@/src/services/auth/free-handle'

const HandleQuerySchema = z.object({
  wanted: z.string().max(40),
})

/** 가입 화면이 아이디를 미리 보여 줄 때 쓴다. 아이디는 원래 공개 정보다. */
export const GET = withRoute(
  async ({ query }) => {
    const { wanted } = parseQuery(HandleQuerySchema, query)
    return ok(await findFreeHandle(wanted))
  },
  {
    auth: 'none',
    rateLimit: { bucket: 'auth-handle', limit: 60, windowSec: 600, by: 'ip' },
  },
)
