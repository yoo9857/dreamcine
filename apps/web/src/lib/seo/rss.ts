import type { RssEpisode } from '@aidream/db'
import { cdnUrl } from '@aidream/storage/cdn'

import { absoluteUrl } from '../site-url'

import { RSS_PATH, SITE_DESCRIPTION } from './site'

/** XML 1.0 이 허용하지 않는 글자가 하나라도 있으면 구독기가 목록 전체를 버린다. */
function isXmlCharacter(character: string): boolean {
  const code = character.codePointAt(0) ?? 0
  return (
    code === 0x9 ||
    code === 0xa ||
    code === 0xd ||
    (code >= 0x20 && code <= 0xd7ff) ||
    (code >= 0xe000 && code <= 0xfffd) ||
    code >= 0x10000
  )
}

function escapeXml(value: string): string {
  return Array.from(value)
    .filter(isXmlCharacter)
    .join('')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** 그림 주소를 못 만들어도 작품 소식은 나가야 한다. */
function imageUrl(key: string | null): string | null {
  if (key === null || key === '') return null
  try {
    return new URL(cdnUrl(key)).href
  } catch {
    return null
  }
}

function itemTitle(episode: RssEpisode): string {
  return episode.title === episode.seriesTitle
    ? episode.title
    : `${episode.title} · ${episode.seriesTitle}`
}

/** 본문은 HTML 이다. 네이버는 그림이 들어 있는 본문을 권한다. */
function itemBody(episode: RssEpisode): string {
  const image = imageUrl(episode.imageKey)
  const description = episode.description?.trim() ?? ''
  return [
    ...(image === null
      ? []
      : [
          `<p><img src="${escapeXml(image)}" alt="${escapeXml(episode.title)}"></p>`,
        ]),
    ...(description === ''
      ? []
      : [`<p>${escapeXml(description).replaceAll(/\r?\n/gu, '<br>')}</p>`]),
    `<p>작품: ${escapeXml(episode.seriesTitle)} · 만든 사람: ${escapeXml(episode.creatorName)}</p>`,
  ].join('')
}

/** 새로 공개된 회차를 최신순으로 알리는 RSS 2.0 문서. */
export function rssXml(episodes: readonly RssEpisode[]): string {
  const latest = episodes[0]
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '<channel>',
    '<title>드림픽소 새 작품</title>',
    `<link>${escapeXml(absoluteUrl('/'))}</link>`,
    `<description>${escapeXml(SITE_DESCRIPTION)}</description>`,
    '<language>ko</language>',
    `<atom:link href="${escapeXml(absoluteUrl(RSS_PATH))}" rel="self" type="application/rss+xml"/>`,
    ...(latest === undefined
      ? []
      : [
          `<lastBuildDate>${new Date(latest.publishedAt).toUTCString()}</lastBuildDate>`,
        ]),
    ...episodes.map((episode) => {
      const url = escapeXml(absoluteUrl(episode.path))
      return [
        '<item>',
        `<title>${escapeXml(itemTitle(episode))}</title>`,
        `<link>${url}</link>`,
        `<guid isPermaLink="true">${url}</guid>`,
        `<pubDate>${new Date(episode.publishedAt).toUTCString()}</pubDate>`,
        `<dc:creator>${escapeXml(episode.creatorName)}</dc:creator>`,
        `<description>${escapeXml(itemBody(episode))}</description>`,
        '</item>',
      ].join('\n')
    }),
    '</channel>',
    '</rss>',
    '',
  ].join('\n')
}
