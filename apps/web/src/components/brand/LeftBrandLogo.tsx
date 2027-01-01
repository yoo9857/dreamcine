import Image from 'next/image'
import React, { type ReactNode } from 'react'

export function LeftBrandLogo({
  priority = false,
}: {
  readonly priority?: boolean
}): ReactNode {
  return (
    <>
      <Image
        src="/brand/dreamfixo-mark.svg"
        alt=""
        width={220}
        height={192}
        priority={priority}
        unoptimized
        className="brand-left-logo"
      />
      <span className="sr-only">Dreamfixo</span>
    </>
  )
}
