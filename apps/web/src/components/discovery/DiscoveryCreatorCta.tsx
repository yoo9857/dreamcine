import Link from 'next/link'
import React, { type ReactNode } from 'react'

import styles from './browse-home.module.css'

export function DiscoveryCreatorCta(): ReactNode {
  return (
    <section className={styles.invite} aria-labelledby="creator-cta-title">
      <div>
        <h2 id="creator-cta-title">다음 선반에는 당신의 이야기를.</h2>
        <p>첫 작품을 만들고 ilog의 관객과 만나보세요.</p>
      </div>
      <div>
        <Link href="/upload">작품 올리기</Link>
        <Link href="/creator-apply">크리에이터 안내</Link>
      </div>
    </section>
  )
}
