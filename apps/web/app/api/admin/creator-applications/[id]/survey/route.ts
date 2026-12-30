import { withRoute } from '@/src/http/handler'
import { noContent } from '@/src/http/response'
import { clearAdminCreatorApplicationSurvey } from '@/src/services/moderation/admin-operations'

export const DELETE = withRoute(
  async ({ session, params }) => {
    await clearAdminCreatorApplicationSurvey(session, params.id ?? '')
    return noContent()
  },
  { auth: 'required' },
)
