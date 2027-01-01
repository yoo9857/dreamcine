// @vitest-environment jsdom
import type { RssEpisode } from '@aidream/db'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GET } from '@/app/feed.xml/route'

import { rssXml } from './rss'
import { homeMetadata } from './site'

const queries = vi.hoisted(() => ({ listRssEpisodes: vi.fn() }))
vi.mock('@aidream/db', () => queries)
vi.mock('next/cache', () => ({ unstable_cache: (query: unknown) => query }))

const episode: RssEpisode = {
  path: '/watch/one',
  title: '1화 로봇 친구들',
  description: '로봇 친구들',
  seriesTitle: '로봇 마을 세상구하기',
  creatorName: '작가',
  imageKey: 'thumbs/asset/poster.jpg',
  publishedAt: '2026-10-07T08:58:37.622Z',
}

function parse(xml: string): Document {
  const document = new DOMParser().parseFromString(xml, 'application/xml')
  expect(document.querySelector('parsererror')).toBeNull()
  return document
}

function text(document: Document, selector: string): string | null | undefined {
  return document.querySelector(selector)?.textContent
}

beforeEach(() => {
  vi.stubEnv('APP_URL', 'https://dreamfixo.com/')
  vi.stubEnv('CDN_BASE_URL', 'https://dreamfixo.com')
  // 전체 검사에서는 이 값이 따로 있고, 주소를 만들 때 먼저 쓰인다.
  vi.stubEnv('NEXT_PUBLIC_CDN_BASE_URL', 'https://dreamfixo.com')
  queries.listRssEpisodes.mockReset().mockResolvedValue([episode])
})
afterEach(() => vi.unstubAllEnvs())

describe('rss feed', () => {
  it('announces a published episode with absolute addresses on our own domain', () => {
    const document = parse(rssXml([episode]))
    expect(text(document, 'channel > link')).toBe('https://dreamfixo.com/')
    expect(text(document, 'item > title')).toBe(
      '1화 로봇 친구들 · 로봇 마을 세상구하기',
    )
    expect(text(document, 'item > link')).toBe(
      'https://dreamfixo.com/watch/one',
    )
    expect(text(document, 'item > guid')).toBe(
      'https://dreamfixo.com/watch/one',
    )
    expect(text(document, 'item > pubDate')).toBe(
      'Wed, 07 Oct 2026 08:58:37 GMT',
    )
    expect(text(document, 'item > description')).toContain(
      '<img src="https://dreamfixo.com/thumbs/asset/poster.jpg"',
    )
  })

  it('does not repeat a title that equals its series title', () => {
    const document = parse(
      rssXml([{ ...episode, title: 'fight', seriesTitle: 'fight' }]),
    )
    expect(text(document, 'item > title')).toBe('fight')
  })

  it('stays valid XML and inert HTML for hostile or broken text', () => {
    const document = parse(
      rssXml([
        {
          ...episode,
          title: 'A & B <script>"\u0000\u000b\ud800',
          description: ']]><script>alert(1)</script>\n둘째 줄',
          imageKey: null,
        },
      ]),
    )
    expect(text(document, 'item > title')).toBe(
      'A & B <script>" · 로봇 마을 세상구하기',
    )
    const body = text(document, 'item > description') ?? ''
    expect(body).not.toContain('<script>')
    expect(body).not.toContain('<img')
    expect(body).toContain('<br>둘째 줄')
  })

  it('serves rss and is linked from the home page', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'application/rss+xml; charset=utf-8',
    )
    parse(await response.text())
    expect(homeMetadata().alternates).toMatchObject({
      canonical: 'https://dreamfixo.com/',
      types: { 'application/rss+xml': 'https://dreamfixo.com/feed.xml' },
    })
  })

  it('stays valid before the first work is published', async () => {
    queries.listRssEpisodes.mockResolvedValue([])
    const document = parse(await (await GET()).text())
    expect(document.querySelectorAll('item')).toHaveLength(0)
  })

  it('asks for a retry instead of an empty list when the database is down', async () => {
    queries.listRssEpisodes.mockRejectedValue(new Error('offline'))
    const response = await GET()
    expect(response.status).toBe(503)
    expect(response.headers.get('retry-after')).toBe('600')
  })
})
