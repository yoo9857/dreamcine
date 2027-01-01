export type PlanLanguage = 'ko' | 'en'
export type PlanRegion = 'KR' | 'US'
export type PlanVariantKey = 'ko-KR' | 'en-KR' | 'en-US'
export interface PlanVariantConfig {
  readonly key: PlanVariantKey
  readonly language: PlanLanguage
  readonly region: PlanRegion
  readonly route: string
  readonly hrefLang: string
  readonly label: string
  readonly shortLabel: string
}

const PRIMARY_PLAN_VARIANT: PlanVariantConfig = {
  key: 'ko-KR',
  language: 'ko',
  region: 'KR',
  route: '/ads-plan',
  hrefLang: 'ko-KR',
  label: '대한민국 · 한국어',
  shortLabel: 'KR · 한국어',
}

/** 실제로 QA가 완료되어 사용자에게 노출하는 언어·시장 조합만 등록한다. */
export const PLAN_VARIANTS: readonly PlanVariantConfig[] = [
  PRIMARY_PLAN_VARIANT,
  {
    key: 'en-KR',
    language: 'en',
    region: 'KR',
    route: '/kr-en/ads-plan',
    hrefLang: 'en-KR',
    label: 'South Korea · English',
    shortLabel: 'KR · English',
  },
  {
    key: 'en-US',
    language: 'en',
    region: 'US',
    route: '/en-us/ads-plan',
    hrefLang: 'en-US',
    label: 'United States · English',
    shortLabel: 'US · English',
  },
]

export function getPlanVariant(
  language: PlanLanguage,
  region: PlanRegion,
): PlanVariantConfig {
  return (
    PLAN_VARIANTS.find(
      (variant) => variant.language === language && variant.region === region,
    ) ?? PRIMARY_PLAN_VARIANT
  )
}

export function getPlanVariantByRoute(
  pathname: string,
): PlanVariantConfig | null {
  return PLAN_VARIANTS.find((variant) => variant.route === pathname) ?? null
}
