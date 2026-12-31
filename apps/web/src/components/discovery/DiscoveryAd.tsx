import Image from 'next/image'
import React, { type ReactNode } from 'react'

import { AD_INQUIRY, type BrowseAd } from '@/src/content/browse-ads'

import styles from './browse-ad.module.css'

/** 선반 사이의 가로 광고. 걸린 광고가 없으면 광고 문의를 받는다. */
export function DiscoveryAd({
  ad,
}: {
  readonly ad: BrowseAd | undefined
}): ReactNode {
  const shown = ad ?? AD_INQUIRY
  return (
    <aside className={styles.slot} aria-label="광고">
      <a
        href={shown.href}
        {...(ad === undefined
          ? {}
          : { target: '_blank', rel: 'sponsored noopener noreferrer' })}
      >
        <Image
          src={shown.image}
          alt=""
          fill
          sizes="(max-width: 1280px) 100vw, 1230px"
        />
        <span className={styles.copy}>
          <small>{ad === undefined ? '광고' : `광고 · ${ad.advertiser}`}</small>
          <strong>{shown.title}</strong>
          <span>{shown.body}</span>
        </span>
        <b>{shown.cta}</b>
      </a>
    </aside>
  )
}
