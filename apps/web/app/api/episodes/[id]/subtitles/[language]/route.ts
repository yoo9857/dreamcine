import { SaveSubtitleSchema } from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { ok } from '@/src/http/response'
import {
  getSubtitleDocument,
  saveSubtitle,
} from '@/src/services/subtitle/subtitle-document'

export const GET = withRoute(
  async ({ params, session }) =>
    ok(
      await getSubtitleDocument(
        session,
        params.id ?? '',
        params.language ?? '',
      ),
    ),
  { auth: 'required' },
)

export const PUT = withRoute(
  async ({ params, session, body }) =>
    ok(
      await saveSubtitle(
        session,
        params.id ?? '',
        params.language ?? '',
        parseBody(SaveSubtitleSchema, body),
      ),
    ),
  { auth: 'required' },
)
