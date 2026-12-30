import { publicPageMetadata } from '@/src/lib/seo/site'

import { CreatorApplicationExperience } from '@/src/components/creator/CreatorApplicationExperience'

export const metadata = publicPageMetadata({
  title: 'AI 영화·드라마 크리에이터 모집',
  description:
    '누구나 AI로 만든 영화와 드라마로 ilog 크리에이터에 지원할 수 있습니다. 작품 링크 하나로 지원하고 진행 방법을 확인하세요.',
  path: '/creator-apply',
})

export default function CreatorApplyPage() {
  return <CreatorApplicationExperience />
}
