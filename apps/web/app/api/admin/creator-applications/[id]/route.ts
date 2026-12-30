import { withRoute } from '@/src/http/handler'
import { noContent } from '@/src/http/response'
import { deleteAdminCreatorApplication } from '@/src/services/moderation/admin-operations'

export const DELETE = withRoute(
  async ({ session, params }) => {
    await deleteAdminCreatorApplication(session, params.id ?? '')
    return noContent()
  },
  { auth: 'required' },
)
