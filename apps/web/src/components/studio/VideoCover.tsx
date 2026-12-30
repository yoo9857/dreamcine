import { Film } from 'lucide-react'
import React, { type ReactNode } from 'react'

import { lengthLabel } from './studio-format'
import styles from './works.module.css'

export function VideoCover({
  url,
  durationSec = null,
}: {
  readonly url: string | null
  readonly durationSec?: number | null
}): ReactNode {
  return (
    <span className={styles.cover}>
      {url === null ? (
        <Film aria-hidden="true" />
      ) : (
        <img src={url} alt="" loading="lazy" />
      )}
      {durationSec === null ? null : <span>{lengthLabel(durationSec)}</span>}
    </span>
  )
}
