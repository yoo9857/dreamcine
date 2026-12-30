import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { requireCapability } from '@/src/auth/server-session'
import { StudioMediaLibrary } from '@/src/components/studio/StudioMediaLibrary'
import styles from '@/src/components/studio/works.module.css'
import { Uploader } from '@/src/components/upload/Uploader'
import { getStudioMediaLibrary } from '@/src/services/studio/get-studio-dashboard'

export const metadata: Metadata = {
  title: '원본 보관함 · ILOG',
}

export default async function UploadPage(): Promise<ReactNode> {
  const session = await requireCapability('upload.create', '/studio/upload')
  const assets = await getStudioMediaLibrary(session)

  return (
    <main className={styles.page}>
      <Link href="/studio" className={styles.back}>
        <ArrowLeft aria-hidden="true" /> 내 작품
      </Link>
      <header className={styles.header}>
        <div>
          <h1>원본 보관함</h1>
          <p>지금까지 올린 영상 파일이에요.</p>
        </div>
      </header>
      <Uploader />
      <StudioMediaLibrary assets={assets} />
    </main>
  )
}
