import { z } from 'zod'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { noContent } from '@/src/http/response'
import { changeEpisodeCover } from '@/src/services/episode/change-episode-cover'

const CoverSchema = z.object({ image: z.string().max(6_000_000) })

export const POST = withRoute(
  async ({ params, session, body }) => {
    const input = parseBody(CoverSchema, body)
    await changeEpisodeCover(params.id ?? '', session, input.image)
    return noContent()
  },
  {
    auth: 'required',
    rateLimit: {
      bucket: 'episode-cover',
      limit: 60,
      windowSec: 3600,
      by: 'user',
    },
  },
)
