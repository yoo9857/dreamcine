import {
  AppError,
  canStartConversation,
  isAuthorRole,
  type SeriesResponse,
  type UserLink,
  type UserProfile,
} from '@aidream/core'
import { Avatar, TierBadge } from '@aidream/ui'
import {
  ArrowRight,
  BadgeCheck,
  Globe,
  Link2,
  Mail,
  MessageCircle,
  PencilLine,
  Play,
  UserPlus,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { getServerSession } from '@/src/auth/server-session'
import { DiscoveryFooter } from '@/src/components/discovery/DiscoveryFooter'
import { DiscoveryTopbar } from '@/src/components/discovery/DiscoveryTopbar'
import {
  compact,
  CreatorWorks,
  type CreatorWorkItem,
} from '@/src/components/profile/CreatorWorks'
import { ProfileShareButton } from '@/src/components/profile/ProfileShareButton'
import { CreatorSeasonAwards } from '@/src/components/user/CreatorSeasonAwards'
import { JsonLd } from '@/src/components/seo/JsonLd'
import { FollowButton } from '@/src/components/social/FollowButton'
import { profileJsonLd } from '@/src/lib/seo/json-ld'
import { absoluteUrlOrNull } from '@/src/lib/site-url'
import '@/src/components/creator/creator-fonts.css'
import '@/src/styles/profile-showcase.css'
import {
  higgsfieldProfile,
  higgsfieldSeriesList,
  higgsfieldWorkCard,
  isHiggsfieldHandle,
} from '@/src/content/higgsfield'
import {
  creatorWorkKind,
  getCreatorWorks,
} from '@/src/services/user/get-creator-works'
import { getProfile } from '@/src/services/user/get-profile'
import {
  getRelatedCreators,
  type RelatedCreator,
} from '@/src/services/user/get-related-creators'

const FALLBACK_POSTERS = [
  '/brand/posters/tomorrow.png',
  '/brand/posters/moon-letter.png',
  '/brand/posters/memory.png',
  '/brand/posters/last-frame.png',
  '/brand/posters/city.png',
] as const

const PREVIEW_TITLES = [
  '내일의 기억',
  '달에게 쓰는 편지',
  '우리가 남긴 계절',
  '마지막 프레임',
  '밤의 도시',
] as const

const PREVIEW_PROFILE: UserProfile = {
  handle: 'hanbin',
  displayName: '한빈',
  bio: '기억에 오래 남는 장면과 사람의 이야기를 만듭니다. 영화와 현실 사이, 아직 이름 붙지 않은 감정을 기록하는 크리에이터입니다.',
  channelDescription: null,
  avatarUrl: null,
  bannerUrl: null,
  channelKeywords: ['AI 드라마', '단편', '감성'],
  country: 'KR',
  locale: 'ko-KR',
  isVerified: true,
  role: 'CREATOR',
  dmPolicy: 'EVERYONE',
  tier: 'GOLD',
  tierPoints: 18_400,
  followerCount: 12_840,
  followingCount: 42,
  seriesCount: 5,
  episodeCount: 23,
  totalViews: '184200',
  joinedAt: new Date('2026-02-01T00:00:00.000Z'),
  trailerEpisodeId: null,
  links: [],
  isFollowing: false,
  isBlocked: false,
}

const PREVIEW_PROFILE_ALIASES: Readonly<Record<string, UserProfile>> = {
  'sora.archive': {
    ...PREVIEW_PROFILE,
    handle: 'sora.archive',
    displayName: '소라',
    bio: '낯선 움직임과 감각적인 색으로 새로운 세계를 기록합니다.',
    avatarUrl: '/brand/profiles/cristobal-valenzuela.jpeg',
    tier: 'GOLD',
    isVerified: true,
    followerCount: 9220,
    seriesCount: 8,
  },
  'minseo.film': {
    ...PREVIEW_PROFILE,
    handle: 'minseo.film',
    displayName: '민서',
    bio: '짧지만 선명한 감정의 순간을 시네마틱 필름으로 전합니다.',
    avatarUrl: '/brand/profiles/minseo-color.webp',
    tier: 'GOLD',
    isVerified: true,
    followerCount: 7810,
    seriesCount: 6,
  },
  'doha.visuals': {
    ...PREVIEW_PROFILE,
    handle: 'doha.visuals',
    displayName: '도하',
    bio: '기술과 상상력이 만나는 비주얼 스토리를 설계합니다.',
    avatarUrl: '/brand/profiles/michael-burns.jpg',
    tier: 'GOLD',
    isVerified: true,
    followerCount: 6340,
    seriesCount: 11,
  },
  'noa.motion': {
    ...PREVIEW_PROFILE,
    handle: 'noa.motion',
    displayName: '노아',
    bio: '리듬과 움직임을 중심으로 한 실험적인 숏폼을 만듭니다.',
    avatarUrl: '/brand/profiles/noa-color.webp',
    tier: 'GOLD',
    isVerified: true,
    followerCount: 5190,
    seriesCount: 7,
  },
  'yoon.frame': {
    ...PREVIEW_PROFILE,
    handle: 'yoon.frame',
    displayName: '윤',
    bio: '사람과 공간 사이의 조용한 서사를 오래 바라봅니다.',
    avatarUrl: '/brand/profiles/james-cameron.jpg',
    tier: 'GOLD',
    isVerified: true,
    followerCount: 4820,
    seriesCount: 4,
  },
}

const PREVIEW_RELATED_CREATORS: readonly RelatedCreator[] = [
  {
    handle: 'sora.archive',
    displayName: '소라',
    avatarUrl: null,
    tier: 'GOLD',
    isVerified: true,
    followerCount: 9220,
    seriesCount: 8,
  },
  {
    handle: 'minseo.film',
    displayName: '민서',
    avatarUrl: null,
    tier: 'GOLD',
    isVerified: true,
    followerCount: 7810,
    seriesCount: 6,
  },
  {
    handle: 'doha.visuals',
    displayName: '도하',
    avatarUrl: null,
    tier: 'GOLD',
    isVerified: true,
    followerCount: 6340,
    seriesCount: 11,
  },
]

const PREVIEW_SERIES: readonly SeriesResponse[] = FALLBACK_POSTERS.map(
  (posterUrl, index) => ({
    id: `preview-${String(index + 1)}`,
    ownerId: 'preview-owner',
    slug: `preview-work-${String(index + 1)}`,
    title: PREVIEW_TITLES.at(index) ?? '이름 없는 작품',
    synopsis: null,
    workType: 'SERIES',
    posterUrl,
    ageRating: 'ALL',
    isCompleted: index < 3,
    commentsOff: false,
    episodeCount: [8, 4, 12, 6, 10][index] ?? 1,
    totalViews: String([284_920, 198_300, 166_420, 98_100, 74_500][index] ?? 0),
    createdAt: '2026-08-26T00:00:00.000Z',
    updatedAt: '2026-08-26T00:00:00.000Z',
  }),
)

const JOINED = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  timeZone: 'Asia/Seoul',
})

/** 미리보기와 제휴 작품은 DB 에 회차가 없다. */
function withoutOpening(series: SeriesResponse): CreatorWorkItem {
  return {
    series,
    posterUrl: series.posterUrl ?? null,
    playHref: null,
    durationSec: null,
    episodeCount: series.episodeCount,
    recent: [],
  }
}

function linkHref(link: UserLink): string {
  return link.kind === 'EMAIL' && !link.url.startsWith('mailto:')
    ? `mailto:${link.url}`
    : link.url
}

function LinkIcon({ kind }: { readonly kind: UserLink['kind'] }): ReactNode {
  if (kind === 'EMAIL') return <Mail aria-hidden="true" />
  if (kind === 'WEBSITE') return <Globe aria-hidden="true" />
  return <Link2 aria-hidden="true" />
}

/**
 * 작가 페이지의 "메시지" 버튼 상태. (ISS-023)
 *
 * 서버가 보낼 때 다시 판정하므로 여기는 안내용이다. 보낼 수 없는 경우를
 * 미리 숨기거나 이유를 붙여, 쓰고 나서야 거절당하는 일을 줄인다.
 */
type MessageEntry =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'INBOX' }
  | { readonly kind: 'LOGIN' }
  | { readonly kind: 'OPEN' }
  | { readonly kind: 'FOLLOWERS_ONLY' }

function messageEntryFor(
  profile: UserProfile,
  signedIn: boolean,
  isSelf: boolean,
): MessageEntry {
  if (isSelf) {
    return isAuthorRole(profile.role) ? { kind: 'INBOX' } : { kind: 'NONE' }
  }
  if (!signedIn) {
    return isAuthorRole(profile.role) && profile.dmPolicy !== 'NOBODY'
      ? { kind: 'LOGIN' }
      : { kind: 'NONE' }
  }
  const gate = canStartConversation({
    senderId: 'viewer',
    recipient: {
      id: 'profile',
      role: profile.role,
      status: 'ACTIVE',
      dmPolicy: profile.dmPolicy,
    },
    senderFollowsRecipient: profile.isFollowing,
    blocked: profile.isBlocked,
  })
  if (gate.allowed) return { kind: 'OPEN' }
  return gate.code === 'E_DM_FOLLOWERS_ONLY'
    ? { kind: 'FOLLOWERS_ONLY' }
    : { kind: 'NONE' }
}

function MessageAction({
  entry,
  handle,
}: {
  readonly entry: MessageEntry
  readonly handle: string
}): ReactNode {
  const compose = `/messages?to=${encodeURIComponent(handle)}`
  switch (entry.kind) {
    case 'NONE':
      return null
    case 'INBOX':
      return (
        <Link href="/messages" className="cp-icon-action" aria-label="메시지함">
          <MessageCircle aria-hidden="true" />
          <span>메시지함</span>
        </Link>
      )
    case 'LOGIN':
      return (
        <Link
          href={`/login?next=${encodeURIComponent(compose)}`}
          className="cp-icon-action"
          aria-label="로그인하고 메시지 보내기"
        >
          <MessageCircle aria-hidden="true" />
          <span>메시지</span>
        </Link>
      )
    case 'OPEN':
      return (
        <Link
          href={compose}
          className="cp-icon-action"
          aria-label="메시지 보내기"
        >
          <MessageCircle aria-hidden="true" />
          <span>메시지</span>
        </Link>
      )
    case 'FOLLOWERS_ONLY':
      // 닫힌 버튼만 두면 왜 안 되는지 모른다. 이유를 버튼에 붙인다.
      return (
        <span
          className="cp-icon-action is-locked"
          role="note"
          title="이 작가는 팔로워의 메시지만 받습니다"
          aria-label="이 작가는 팔로워의 메시지만 받습니다"
        >
          <MessageCircle aria-hidden="true" />
          <span>팔로워만 메시지</span>
        </span>
      )
  }
}

function RelatedCreatorCard({
  creator,
}: {
  readonly creator: RelatedCreator
}): ReactNode {
  return (
    <li>
      <Link href={`/u/${creator.handle}`} className="cp-related-card">
        <Avatar
          name={creator.displayName}
          src={creator.avatarUrl}
          size="lg"
          className="cp-related-avatar"
        />
        <span>
          <strong>
            {creator.displayName}
            {creator.isVerified ? (
              <BadgeCheck role="img" aria-label="인증 채널" />
            ) : null}
          </strong>
          <small>
            {[
              ...(creator.seriesCount > 0
                ? [`작품 ${String(creator.seriesCount)}편`]
                : []),
              `팔로워 ${compact(creator.followerCount)}`,
            ].join(' · ')}
          </small>
        </span>
      </Link>
    </li>
  )
}

/**
 * 프로필 메타데이터.
 *
 * DB 조회가 실패하거나 핸들이 없으면 핸들만 담은 최소 메타로 떨어진다.
 * 메타데이터 실패가 페이지 실패가 되면 안 된다.
 */
export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ handle: string }>
}): Promise<Metadata> {
  const { handle } = await params
  const canonical = absoluteUrlOrNull(`/u/${handle}`)

  let profile: UserProfile | null = isHiggsfieldHandle(handle)
    ? higgsfieldProfile()
    : null
  if (profile === null) {
    try {
      profile = await getProfile(handle, null)
    } catch {
      profile = null
    }
  }
  if (profile === null) {
    return {
      title: `@${handle}`,
      robots: { index: false, follow: true },
      ...(canonical === null ? {} : { alternates: { canonical } }),
    }
  }

  const description =
    profile.channelDescription ??
    profile.bio ??
    `${profile.displayName}(@${profile.handle})의 작품 ${String(profile.seriesCount)}편`
  const title = `${profile.displayName} (@${profile.handle})`

  return {
    title,
    description,
    keywords:
      profile.channelKeywords.length === 0
        ? undefined
        : [...profile.channelKeywords],
    ...(canonical === null ? {} : { alternates: { canonical } }),
    robots: { index: true, follow: true },
    openGraph: {
      type: 'profile',
      title,
      description,
      siteName: '드림픽소',
      locale: profile.locale,
      ...(canonical === null ? {} : { url: canonical }),
      ...(profile.bannerUrl === null
        ? profile.avatarUrl === null
          ? {}
          : { images: [{ url: profile.avatarUrl }] }
        : { images: [{ url: profile.bannerUrl }] }),
    },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function ProfilePage({
  params,
}: {
  readonly params: Promise<{ handle: string }>
}): Promise<ReactNode> {
  const [{ handle }, session] = await Promise.all([params, getServerSession()])
  const isPartner = isHiggsfieldHandle(handle)

  try {
    const previewProfile = isPartner
      ? undefined
      : handle === 'hanbin'
        ? PREVIEW_PROFILE
        : process.env.NODE_ENV === 'development' && !process.env.DATABASE_URL
          ? PREVIEW_PROFILE_ALIASES[handle]
          : undefined
    const isPortfolioPreview = previewProfile !== undefined
    const [profile, works, relatedCreators]: [
      UserProfile,
      readonly CreatorWorkItem[],
      readonly RelatedCreator[],
    ] = isPartner
      ? [
          higgsfieldProfile(),
          higgsfieldSeriesList().map((item) => ({
            ...withoutOpening(item),
            override: higgsfieldWorkCard(item.id) ?? undefined,
          })),
          [],
        ]
      : isPortfolioPreview
        ? [
            previewProfile,
            PREVIEW_SERIES.map(withoutOpening),
            PREVIEW_RELATED_CREATORS,
          ]
        : await Promise.all([
            getProfile(handle, session),
            getCreatorWorks(handle),
            getRelatedCreators(handle),
          ])
    const isSelf = !isPartner && session?.user.handle === profile.handle
    const messageEntry = messageEntryFor(profile, session !== null, isSelf)

    // 숫자는 이 화면에 실제로 보이는 공개 작품에서 센다. 프로필 집계는 비공개
    // 작품까지 세어 "작품 9편" 아래에 6편만 보이는 어긋남을 만들었다.
    const views = works.reduce(
      (sum, work) => sum + Number(work.series.totalViews),
      0,
    )
    // 맨 위에는 가장 많이 본 작품의 장면을 건다. 세로 영상은 넓은 자리에
    // 맞지 않으므로 가로 작품이 하나도 없을 때만 쓴다.
    const top = [...works].sort(
      (left, right) =>
        Number(creatorWorkKind(left.series) === 'SHORT') -
          Number(creatorWorkKind(right.series) === 'SHORT') ||
        Number(right.series.totalViews) - Number(left.series.totalViews),
    )[0]
    // 세로 작품만 있으면 한 장을 늘리지 않고 여러 장면을 나란히 건다.
    const portraits =
      profile.bannerUrl === null &&
      top !== undefined &&
      creatorWorkKind(top.series) === 'SHORT'
        ? [...new Set(works.map((work) => work.posterUrl))].filter(
            (url) => url !== null,
          )
        : []
    const heroImages =
      portraits.length >= 3
        ? portraits.slice(0, 5)
        : [profile.bannerUrl ?? top?.posterUrl].filter((url) => url != null)
    // 한 편뿐이면 맨 위 장면이 곧 그 작품이다. 아래에 또 놓지 않는다.
    const onlyWork =
      works.length === 1 &&
      profile.bannerUrl === null &&
      top?.playHref != null &&
      creatorWorkKind(top.series) !== 'SERIES'
    const playHref = top?.override?.href ?? top?.playHref
    const about = profile.bio ?? profile.channelDescription
    const links = [...profile.links].sort(
      (left, right) => left.order - right.order,
    )

    return (
      <div className="creator-page" id="discovery-top">
        <JsonLd
          document={profileJsonLd({
            handle: profile.handle,
            displayName: profile.displayName,
            description: profile.channelDescription ?? profile.bio,
            avatarUrl: profile.avatarUrl,
            followerCount: profile.followerCount,
            joinedAt: profile.joinedAt,
          })}
        />
        <DiscoveryTopbar user={session?.user ?? null} />

        <main className="cp">
          <section
            className="cp-hero"
            data-art={heroImages.length > 0}
            aria-labelledby="cp-name"
          >
            {heroImages.length === 0 ? null : (
              <div className="cp-hero-art" aria-hidden="true">
                {heroImages.map((url) => (
                  <img key={url} src={url} alt="" fetchPriority="high" />
                ))}
              </div>
            )}

            <Avatar
              name={profile.displayName}
              src={profile.avatarUrl}
              size="lg"
              className="cp-avatar"
            />

            <div className="cp-identity">
              <h1 id="cp-name">
                {profile.displayName}
                {profile.isVerified ? (
                  <BadgeCheck
                    className="cp-verified"
                    role="img"
                    aria-label="인증 채널"
                  />
                ) : null}
              </h1>
              <p className="cp-handle">
                <span>@{profile.handle}</span>
                <TierBadge tier={profile.tier} size="sm" />
                <CreatorSeasonAwards handle={profile.handle} />
                <span>{JOINED.format(profile.joinedAt)} 가입</span>
              </p>
            </div>

            <div className="cp-about">
              {about === null ? (
                // 쓰지 않은 소개를 지어내지 않는다. 본인에게만 쓸 곳을 알려준다.
                isSelf ? (
                  <Link href="/account#profile">소개를 써 주세요</Link>
                ) : null
              ) : (
                <p>{about}</p>
              )}
              {profile.channelKeywords.length === 0 ? null : (
                <ul className="cp-tags" aria-label="채널 키워드">
                  {profile.channelKeywords.map((keyword) => (
                    <li key={keyword}>#{keyword}</li>
                  ))}
                </ul>
              )}
              <dl className="cp-stats">
                {profile.followerCount === null ? null : (
                  <div>
                    <dt>팔로워</dt>
                    <dd>{compact(profile.followerCount)}</dd>
                  </div>
                )}
                <div>
                  <dt>작품</dt>
                  <dd>{works.length}</dd>
                </div>
                {views === 0 ? null : (
                  <div>
                    <dt>조회</dt>
                    <dd>{compact(views)}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="cp-actions">
              {isPartner ? null : isSelf ? (
                <Link href="/account#profile" className="cp-manage">
                  <PencilLine aria-hidden="true" />
                  프로필 관리
                </Link>
              ) : session === null ? (
                // 비활성 버튼은 고장처럼 보인다. 로그인 후 이 화면으로 돌아온다.
                <Link
                  href={`/login?next=${encodeURIComponent(`/u/${profile.handle}`)}`}
                  className="cp-follow-login"
                >
                  <UserPlus aria-hidden="true" />
                  팔로우
                </Link>
              ) : (
                <div className="cp-follow">
                  <FollowButton
                    handle={profile.handle}
                    initialFollowing={profile.isFollowing}
                    initialCount={profile.followerCount ?? 0}
                    disabled={profile.isBlocked}
                  />
                </div>
              )}
              {isPartner ? null : (
                <MessageAction entry={messageEntry} handle={profile.handle} />
              )}
              <ProfileShareButton
                title={`${profile.displayName} (@${profile.handle}) · 드림픽소`}
              />
              {links.length === 0 ? null : (
                <ul className="cp-links" aria-label="외부 링크">
                  {links.map((link) => (
                    <li key={link.id}>
                      <a
                        href={linkHref(link)}
                        target={link.kind === 'EMAIL' ? undefined : '_blank'}
                        rel="noopener noreferrer nofollow"
                      >
                        <LinkIcon kind={link.kind} />
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {top === undefined || playHref == null ? null : (
              <Link href={playHref} className="cp-spotlight">
                <Play aria-hidden="true" fill="currentColor" />
                <span>
                  <small>{onlyWork ? '첫 작품' : '대표작'}</small>
                  <strong>{top.series.title}</strong>
                </span>
              </Link>
            )}
          </section>

          {onlyWork ? null : works.length === 0 ? (
            <div className="cp-empty">
              <strong>아직 공개한 작품이 없어요</strong>
              {isSelf ? <Link href="/upload">첫 영상 올리기</Link> : null}
            </div>
          ) : (
            <CreatorWorks works={works} />
          )}

          {relatedCreators.length === 0 ? null : (
            <section className="cp-section" aria-labelledby="cp-related">
              <header className="cp-section-head">
                <h2 id="cp-related">다른 작가</h2>
                <Link href="/creators" className="cp-more">
                  모든 작가 <ArrowRight aria-hidden="true" />
                </Link>
              </header>
              <ul className="cp-related">
                {relatedCreators.map((creator) => (
                  <RelatedCreatorCard key={creator.handle} creator={creator} />
                ))}
              </ul>
            </section>
          )}
        </main>

        <DiscoveryFooter handle={session?.user.handle ?? null} />
      </div>
    )
  } catch (error: unknown) {
    if (error instanceof AppError && error.code === 'E_USER_NOT_FOUND') {
      notFound()
    }
    throw error
  }
}
