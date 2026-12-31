import {
  CreateSubtitleSchema,
  LIMITS,
  SaveSubtitleSchema,
  SubtitleVisibilitySchema,
} from '@aidream/core'

import { withRoute } from '@/src/http/handler'
import { parseBody } from '@/src/http/parse'
import { created, noContent, ok } from '@/src/http/response'
import {
  createSubtitle,
  getSubtitleDocument,
  publishSubtitle,
  removeSubtitle,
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

export const POST = withRoute(
  async ({ params, session, body }) =>
    created(
      await createSubtitle(
        session,
        params.id ?? '',
        params.language ?? '',
        parseBody(CreateSubtitleSchema, body),
      ),
    ),
  {
    auth: 'required',
    rateLimit: {
      bucket: 'subtitle-create',
      limit: LIMITS.SUBTITLE_CREATES_HOURLY,
      windowSec: 3600,
      by: 'user',
    },
  },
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

export const PATCH = withRoute(
  async ({ params, session, body }) => {
    const { isPublished } = parseBody(SubtitleVisibilitySchema, body)
    await publishSubtitle(
      session,
      params.id ?? '',
      params.language ?? '',
      isPublished,
    )
    return noContent()
  },
  { auth: 'required' },
)

export const DELETE = withRoute(
  async ({ params, session }) => {
    await removeSubtitle(session, params.id ?? '', params.language ?? '')
    return noContent()
  },
  { auth: 'required' },
)
