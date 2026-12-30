import { loadCapacity, ServerEnvSchema } from '@aidream/core'
import { listSeriesPlaces } from '@aidream/db'
import { cdnUrl } from '@aidream/storage/cdn'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { getServerSession } from '@/src/auth/server-session'
import { UploadFlow } from '@/src/components/upload-flow/UploadFlow'

export const metadata: Metadata = {
  title: '영상 올리기',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

/**
 * 로그인한 사람이면 누구나 여는 화면이다. 크리에이터 권한은 묻지 않는다 —
 * 첫 업로드 요청이 권한을 만든다. (`startCreating`)
 */
export default async function UploadPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ series?: string | string[] }>
}): Promise<ReactNode> {
  const session = await getServerSession()
  if (session === null) redirect('/login?next=%2Fupload')
  if (session.user.status !== 'ACTIVE') redirect('/')

  const works = await listSeriesPlaces(session.userId)
  const { series } = await searchParams
  const capacity = loadCapacity(
    ServerEnvSchema.shape.CAPACITY_TIER.parse(process.env.CAPACITY_TIER),
  )

  return (
    <UploadFlow
      maxBytes={capacity.uploadMaxBytes}
      maxDurationSec={capacity.videoMaxDurationSec}
      works={works.map((work) => ({
        id: work.id,
        title: work.title,
        season: work.season,
        recent: work.recent.map((episode) => ({
          number: episode.number,
          thumbUrl: episode.thumbKey === null ? null : cdnUrl(episode.thumbKey),
        })),
      }))}
      startSeriesId={works.find((work) => work.id === series)?.id}
    />
  )
}
