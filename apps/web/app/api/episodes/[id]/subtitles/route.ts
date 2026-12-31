import {
  LIMITS,
  RequestSubtitleSchema,
  SpokenLanguageSchema,
} from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { accepted, noContent, ok } from '@/src/http/response'
import { getSubtitleOverview } from '@/src/services/subtitle/get-subtitle-overview'
import {
  cancelSubtitle,
  requestSubtitle,
} from '@/src/services/subtitle/request-subtitle'
import { changeSpokenLanguage } from '@/src/services/subtitle/subtitle-document'

export const GET = withRoute(
  async ({ params, session }) =>
    ok(await getSubtitleOverview(session, params.id ?? '')),
  { auth: 'required' },
)

export const POST = withRoute(
  async ({ params, session, body }) => {
    const id = params.id ?? ''
    await requestSubtitle(session, id, parseBody(RequestSubtitleSchema, body))
    return accepted(await getSubtitleOverview(session, id))
  },
  {
    auth: 'required',
    rateLimit: {
      bucket: 'subtitle-request',
      limit: LIMITS.SUBTITLE_REQUESTS_HOURLY,
      windowSec: 3600,
      by: 'user',
    },
  },
)

export const PATCH = withRoute(
  async ({ params, session, body }) => {
    const { spokenLanguage } = parseBody(SpokenLanguageSchema, body)
    await changeSpokenLanguage(session, params.id ?? '', spokenLanguage)
    return noContent()
  },
  { auth: 'required' },
)

export const DELETE = withRoute(
  async ({ params, session }) => {
    await cancelSubtitle(session, params.id ?? '')
    return noContent()
  },
  { auth: 'required' },
)
