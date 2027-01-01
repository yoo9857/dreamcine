import { listRssEpisodes } from '@aidream/db'
import { unstable_cache } from 'next/cache'

import { getLogger } from '@/src/lib/logger'
import { rssXml } from '@/src/lib/seo/rss'

// Resolve APP_URL and the database on the server, never while building the image.
export const dynamic = 'force-dynamic'

const ITEM_LIMIT = 50
const cachedEpisodes = unstable_cache(listRssEpisodes, ['public-rss-v1'], {
  revalidate: 600,
})

export async function GET(): Promise<Response> {
  try {
    return new Response(rssXml(await cachedEpisodes(ITEM_LIMIT)), {
      headers: {
        'content-type': 'application/rss+xml; charset=utf-8',
        'cache-control': 'public, max-age=300',
      },
    })
  } catch {
    // An empty feed would read as "every work was removed", so ask for a retry.
    getLogger().warn({}, 'rss feed unavailable')
    return new Response('', {
      status: 503,
      headers: { 'retry-after': '600', 'cache-control': 'no-store' },
    })
  }
}
