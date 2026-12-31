import { withRoute } from '@/src/http/handler'
import { ok } from '@/src/http/response'
import { unlockEpisode } from '@/src/services/rewards/unlock-episode'

export const POST = withRoute(
  async ({ req, session, params }) =>
    ok(
      await unlockEpisode({
        episodeId: params.id ?? '',
        session,
        cookieHeader: req.headers.get('cookie'),
        now: new Date(),
      }),
    ),
  {
    auth: 'required',
    rateLimit: {
      bucket: 'episode-unlock',
      limit: 60,
      windowSec: 60,
      by: 'user',
    },
  },
)
