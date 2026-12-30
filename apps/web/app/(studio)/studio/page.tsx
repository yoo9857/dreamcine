import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { requireCapability } from '@/src/auth/server-session'
import { countLabel } from '@/src/components/studio/studio-format'
import { StudioWorks } from '@/src/components/studio/StudioWorks'
import styles from '@/src/components/studio/works.module.css'
import { getStudioHome } from '@/src/services/studio/get-studio-works'

export const metadata: Metadata = { title: '내 작품 · ILOG' }

export default async function StudioPage(): Promise<ReactNode> {
  const session = await requireCapability('series.create', '/studio')
  const { loose, totals, works } = await getStudioHome(session)
  const empty = works.length === 0 && loose.length === 0

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>내 작품</h1>
        {empty ? null : (
          <dl>
            {(
              [
                ['조회', totals.views],
                ['팔로워', totals.followers],
                ['좋아요', totals.likes],
                ['댓글', totals.comments],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{countLabel(value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>
      {empty ? (
        <div className={styles.first}>
          <h2>첫 영상을 올려보세요</h2>
          <p>영상을 고르고 제목만 쓰면 공개까지 끝나요.</p>
          <Link href="/upload">영상 올리기</Link>
        </div>
      ) : (
        <StudioWorks works={works} loose={loose} />
      )}
    </main>
  )
}
