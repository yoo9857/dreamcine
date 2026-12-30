import React, { type ReactNode } from 'react'

import styles from './upload-flow.module.css'
import type { ReleaseFlow } from './use-release-flow'

/** 지금 고른 대표 장면. 아직 못 뽑았으면 영상 자체를 보여준다. */
export function CoverImage({
  flow,
}: {
  readonly flow: ReleaseFlow
}): ReactNode {
  const frame =
    flow.frames[flow.cover] ??
    (flow.source === undefined ? (flow.poster ?? undefined) : undefined)
  return (
    <div className={styles.screen} data-portrait={flow.portrait}>
      {frame !== undefined ? (
        <img src={frame} alt="대표 장면" />
      ) : flow.source === undefined || flow.previewFailed ? (
        <p>
          {flow.source === undefined
            ? '지난번에 올린 영상이에요.'
            : '대표 장면은 변환이 끝나면 자동으로 정해져요.'}
        </p>
      ) : (
        <video src={flow.source} muted playsInline preload="metadata" />
      )}
    </div>
  )
}
