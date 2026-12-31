import { CONTACT_MAILTO } from './contact'

/**
 * 둘러보기의 가로 광고 자리.
 *
 * 아직 관리 화면이 없어 여기서 직접 더한다. 기간이 맞는 첫 광고 하나만 보이고,
 * 없으면 광고 문의 안내가 그 자리를 채운다. 화면에는 늘 "광고" 라고 표시한다.
 */
export interface BrowseAd {
  readonly id: string
  /** 광고주 이름. "광고" 표시 옆에 함께 보인다. */
  readonly advertiser: string
  readonly title: string
  readonly body: string
  readonly cta: string
  readonly href: string
  /** 가로로 긴 그림. 왼쪽 절반에는 글이 놓인다. */
  readonly image: string
  /** 게재 첫날과 마지막 날. 한국 날짜, YYYY-MM-DD. */
  readonly startsOn: string
  readonly endsOn: string
}

export const BROWSE_ADS: readonly BrowseAd[] = []

export const AD_INQUIRY = {
  title: '이 자리에 브랜드를 소개하세요',
  body: 'AI 영화와 드라마를 보러 온 분들이 둘러보는 자리입니다.',
  cta: '광고 문의',
  href: `${CONTACT_MAILTO}?subject=${encodeURIComponent('ilog 광고 문의')}`,
  image: '/brand/creator/cinematic-silk-poster.jpg',
} as const
