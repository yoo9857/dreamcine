import Image from 'next/image'
import React, { type ReactNode } from 'react'

const logos = {
  /** 머리말과 바닥글: 이름까지 있는 배너형. 글자가 흰색이라 어두운 바탕에 쓴다. */
  banner: { src: '/brand/dreamfixo-logo.svg', width: 1150, height: 200 },
  /** 밝은 바탕에 쓰는 배너형. */
  ink: { src: '/brand/dreamfixo-logo-ink.svg', width: 1150, height: 200 },
  /** 좁은 자리: 마크만. */
  mark: { src: '/brand/dreamfixo-mark.svg', width: 220, height: 192 },
} as const

export function LeftBrandLogo({
  priority = false,
  variant = 'banner',
}: {
  readonly priority?: boolean
  readonly variant?: keyof typeof logos
}): ReactNode {
  return (
    <>
      <Image
        {...logos[variant]}
        alt=""
        priority={priority}
        unoptimized
        className="brand-left-logo"
      />
      <span className="sr-only">Dreamfixo</span>
    </>
  )
}
