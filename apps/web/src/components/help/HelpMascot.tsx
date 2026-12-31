import React, { type ReactNode } from 'react'

/**
 * 원본은 129KB 인데 72px 로 보인다. 줄인 그림을 받고(3배 화면까지 선명한 256px),
 * 첫 화면보다 먼저 받지 않게 한다 — `low` 가 아니면 React 가 모든 화면의 머리에
 * 먼저 받으라고 적는다. `next/image` 부품은 모든 화면에 코드 6KB 를 더해 쓰지 않는다.
 */
export function HelpMascot(): ReactNode {
  return (
    <img
      src="/_next/image?url=%2Fbrand%2Fhelp-mascot.png&w=256&q=75"
      alt=""
      width={72}
      height={72}
      fetchPriority="low"
    />
  )
}
