import { isShortFormWork, type FeedItem } from '@aidream/core'

/** 둘러보기 선반의 작품 한 장. */
export interface StoryCard {
  readonly id: string
  readonly href: string
  readonly title: string
  /** 회차 제목이 작품 제목과 같으면 두 번 적지 않는다. */
  readonly seriesTitle: string | null
  readonly creator: string
  readonly imageUrl: string | null
  /** 아직 몇 번 안 본 작품에는 숫자를 적지 않는다. */
  readonly views: string | null
  readonly durationSec: number | null
  readonly vertical: boolean
  /** 마우스를 올렸을 때 미리 보여줄 영상. 나이 확인이 필요한 작품은 없다. */
  readonly previewId: string | null
}

/** 첫 화면에서 차례로 소개하는 작품. */
export interface HeroStory {
  readonly episodeId: string
  readonly seriesId: string
  readonly title: string
  readonly episodeTitle: string | null
  readonly creator: string
  readonly imageUrl: string | null
  readonly durationSec: number | null
  readonly portrait: boolean
  readonly likeCount: number
  readonly isLiked: boolean
}

export interface BrowseShelves {
  readonly ranked: readonly StoryCard[]
  readonly latest: readonly StoryCard[]
  readonly long: readonly StoryCard[]
  readonly short: readonly StoryCard[]
}

const HERO_COUNT = 5
/** 작품이 이만큼까지면 선반을 나누지 않고 순위 한 줄에 모두 보여준다. */
const SINGLE_ROW = 10
const RANKED = 8
const LATEST = 8
/**
 * 남은 작품이 이보다 적으면 그 선반을 만들지 않고 새 작품 줄에 잇는다. 몇 장만
 * 놓인 줄은 넓은 화면에서 비어 보인다. 세로 작품은 폭이 좁아 더 많이 필요하다.
 */
const LONG = { least: 3, most: 5 }
const SHORT = { least: 6, most: 12 }

const MIN_VIEWS = 10n

const COMPACT = new Intl.NumberFormat('ko-KR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

/** 같은 작품의 여러 회차가 첫 화면을 차지하지 않게 작품마다 하나만 고른다. */
export function heroStories(items: readonly FeedItem[]): readonly HeroStory[] {
  const seen = new Set<string>()
  const unique = items.filter((item) => {
    if (seen.has(item.series.id)) return false
    seen.add(item.series.id)
    return true
  })
  const pictured = unique.filter((item) => item.thumbUrl !== null)
  return (pictured.length === 0 ? unique.slice(0, 1) : pictured)
    .slice(0, HERO_COUNT)
    .map((item) => ({
      episodeId: item.episodeId,
      seriesId: item.series.id,
      title: item.series.title,
      episodeTitle: item.title === item.series.title ? null : item.title,
      creator: item.creator.displayName,
      imageUrl: item.thumbUrl,
      durationSec: item.durationSec,
      portrait: isShortFormWork(item),
      likeCount: item.likeCount,
      isLiked: item.isLiked,
    }))
}

function cardFrom(item: FeedItem): StoryCard {
  const views = BigInt(item.viewCount)
  return {
    id: item.episodeId,
    href: `/watch/${item.episodeId}`,
    title: item.title,
    seriesTitle: item.title === item.series.title ? null : item.series.title,
    creator: item.creator.displayName,
    imageUrl: item.thumbUrl,
    views: views < MIN_VIEWS ? null : COMPACT.format(views),
    durationSec: item.durationSec,
    vertical: isShortFormWork(item),
    previewId: item.ageRating === 'ALL' ? item.episodeId : null,
  }
}

/** 조회수가 큰 순서. 같으면 원래 순서를 지킨다. */
function byViews(items: readonly FeedItem[]): readonly FeedItem[] {
  return [...items].sort((left, right) => {
    const a = BigInt(left.viewCount)
    const b = BigInt(right.viewCount)
    return a === b ? 0 : b > a ? 1 : -1
  })
}

/**
 * 한 작품은 선반 하나에만 놓는다. 작품이 적을 때 같은 그림이 줄마다 되풀이되던
 * 것을 막는다. 작품이 모자란 선반은 빈 목록이다.
 */
export function browseShelves(
  popular: readonly FeedItem[],
  latest: readonly FeedItem[],
): BrowseShelves {
  const all = new Map<string, FeedItem>()
  for (const item of [...popular, ...latest])
    if (!all.has(item.episodeId)) all.set(item.episodeId, item)
  const ranking = byViews([...all.values()])
  if (ranking.length <= SINGLE_ROW)
    return { ranked: ranking.map(cardFrom), latest: [], long: [], short: [] }

  const ranked = ranking.slice(0, RANKED)
  const shown = new Set(ranked.map((item) => item.episodeId))
  const rest = [...latest, ...ranking]
    .filter((item) => {
      if (shown.has(item.episodeId)) return false
      shown.add(item.episodeId)
      return true
    })
    .map(cardFrom)
  const others = rest.slice(LATEST)
  const wide = others.filter((card) => !card.vertical)
  const tall = others.filter((card) => card.vertical)
  return {
    ranked: ranked.map(cardFrom),
    latest: [
      ...rest.slice(0, LATEST),
      ...(wide.length < LONG.least ? wide : []),
      ...(tall.length < SHORT.least ? tall : []),
    ],
    long: wide.length < LONG.least ? [] : wide.slice(0, LONG.most),
    short: tall.length < SHORT.least ? [] : tall.slice(0, SHORT.most),
  }
}

/** 312 → '5:12' */
export function clock(durationSec: number): string {
  const hours = Math.floor(durationSec / 3600)
  const minutes = Math.floor((durationSec % 3600) / 60)
  const seconds = String(durationSec % 60).padStart(2, '0')
  return hours === 0
    ? `${String(minutes)}:${seconds}`
    : `${String(hours)}:${String(minutes).padStart(2, '0')}:${seconds}`
}

/** 312 → '5분 12초' */
export function runningTime(durationSec: number): string {
  if (durationSec < 60) return `${String(durationSec)}초`
  const hours = Math.floor(durationSec / 3600)
  const minutes = Math.floor((durationSec % 3600) / 60)
  if (hours > 0)
    return minutes === 0
      ? `${String(hours)}시간`
      : `${String(hours)}시간 ${String(minutes)}분`
  const seconds = durationSec % 60
  return seconds === 0
    ? `${String(minutes)}분`
    : `${String(minutes)}분 ${String(seconds)}초`
}
