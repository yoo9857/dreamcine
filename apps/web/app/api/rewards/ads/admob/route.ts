import { withRoute } from '@/src/http/handler'
import { ok } from '@/src/http/response'
import { logRejection } from '@/src/lib/log-rejection'
import { grantAdReward } from '@/src/services/rewards/grant-ad-reward'

/** Google 이 부른다. 본인 확인은 질의 문자열의 서명으로 한다. */
export const GET = withRoute(
  async ({ req }) => {
    const rawQuery = new URL(req.url).search.slice(1)
    await logRejection('ad callback rejected', () =>
      grantAdReward(rawQuery, new Date()),
    )
    return ok({ received: true })
  },
  {
    auth: 'none',
    // 여러 회원의 알림이 같은 Google 주소에서 온다.
    rateLimit: { bucket: 'ad-reward', limit: 1200, windowSec: 60, by: 'ip' },
  },
)
