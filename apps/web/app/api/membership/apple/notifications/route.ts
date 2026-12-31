import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { ok } from '@/src/http/response'
import { logRejection } from '@/src/lib/log-rejection'
import {
  AppStoreNotificationSchema,
  handleAppStoreNotification,
} from '@/src/services/membership/handle-app-store-notification'

/** Apple 이 부른다. 쿠키를 쓰지 않으며 본인 확인은 본문의 서명으로 한다. */
export const POST = withRoute(
  async ({ body }) => {
    const { signedPayload } = parseBody(AppStoreNotificationSchema, body)
    await logRejection('app store notification rejected', () =>
      handleAppStoreNotification(signedPayload),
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
