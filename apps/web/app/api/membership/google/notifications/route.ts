import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { ok } from '@/src/http/response'
import { logRejection } from '@/src/lib/log-rejection'
import {
  PlayPushSchema,
  handlePlayNotification,
} from '@/src/services/membership/handle-play-notification'

/** Google Pub/Sub 이 부른다. 쿠키를 쓰지 않으며 본인 확인은 서명된 토큰으로 한다. */
export const POST = withRoute(
  async ({ req, body }) => {
    const { message } = parseBody(PlayPushSchema, body)
    await logRejection('play store notification rejected', () =>
      handlePlayNotification(
        req.headers.get('authorization'),
        message.data,
        new Date(),
      ),
    )
    return ok({ received: true })
  },
  {
    auth: 'none',
    csrf: false,
    rateLimit: {
      bucket: 'membership-notifications',
      limit: 1200,
      windowSec: 60,
      by: 'ip',
    },
  },
)
