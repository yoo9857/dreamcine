'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { type ReactNode } from 'react'

import { usePolling } from '@/src/components/messages/use-polling'
import type { StudioMediaItem } from '@/src/services/studio/get-studio-dashboard'

import { isConverting } from './EpisodeState'
import { LooseVideoRow } from './LooseVideoRow'
import { dayLabel } from './studio-format'
import { VideoCover } from './VideoCover'
import styles from './works.module.css'

const REFRESH_MS = 5_000

/** 올린 파일 전부. 아직 작품이 아닌 것이 위에 온다 — 할 일이 남은 것들이다. */
export function StudioMediaLibrary({
  assets,
}: {
  readonly assets: readonly StudioMediaItem[]
}): ReactNode {
  const router = useRouter()
  usePolling(
    () => {
      router.refresh()
      return Promise.resolve()
    },
    REFRESH_MS,
    assets.some((asset) => isConverting({ assetStatus: asset.status })),
  )
  if (assets.length === 0)
    return <p className={styles.nothing}>아직 올린 영상이 없어요.</p>

  return (
    <ul className={styles.list}>
      {assets
        .filter((asset) => asset.episode === null)
        .map((asset) => (
          <LooseVideoRow
            key={asset.id}
            video={{
              assetId: asset.id,
              fileName: asset.fileName,
              status: asset.status,
              coverUrl: asset.posterUrl,
              durationSec: asset.durationSec,
              createdAt: asset.createdAt,
            }}
          />
        ))}
      {assets.map((asset) =>
        asset.episode === null ? null : (
          <li key={asset.id} className={styles.row} data-loose="true">
            <VideoCover url={asset.posterUrl} durationSec={asset.durationSec} />
            <div className={styles.main}>
              <h2>{asset.fileName}</h2>
              <p>
                {asset.episode.title} ·{' '}
                {asset.status === 'FAILED'
                  ? '변환하지 못했어요.'
                  : dayLabel(asset.createdAt)}
              </p>
            </div>
            <div className={styles.actions}>
              <Link href={`/studio/series/${asset.episode.seriesId}`}>
                작품 보기
                <span className="sr-only">: {asset.episode.title}</span>
              </Link>
            </div>
          </li>
        ),
      )}
    </ul>
  )
}
