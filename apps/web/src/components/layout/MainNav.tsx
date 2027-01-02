import { can } from '@aidream/core'
import Link from 'next/link'
import React, { type ReactNode } from 'react'

import { actorFromSession } from '@/src/auth/actor'
import type { RouteSession } from '@/src/auth/types'
import { LeftBrandLogo } from '@/src/components/brand/LeftBrandLogo'
import { NavigationLinks } from './NavigationLinks'
import { GuestSessionActions } from './GuestSessionActions'

export function MainNav({
  session,
  pending = false,
}: {
  readonly session: RouteSession | null
  readonly pending?: boolean
}): ReactNode {
  // "스튜디오" 진입점은 제작 권한이 있는 사람에게만 보인다. 역할 문자열을
  // 직접 비교하지 않는다 — PARTNER 가 생겼을 때 이 자리를 놓치면 파트너에게
  // 스튜디오가 사라진다. (07_AUTH_SECURITY.md §2)
  const creatorRegistered = can(actorFromSession(session), 'series.create')

  return (
    <>
      <aside className="aidream-rail" aria-label="주요 메뉴">
        <Link
          href={session === null ? '/' : '/browse'}
          className="aidream-rail-brand"
          aria-label="드림픽소 홈"
        >
          <LeftBrandLogo variant="mark" />
        </Link>
        {pending ? (
          <div className="aidream-nav-skeleton" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        ) : (
          <NavigationLinks
            authenticated={session !== null}
            creatorRegistered={creatorRegistered}
          />
        )}
      </aside>

      {session === null && !pending ? <GuestSessionActions /> : null}

      {pending ? null : (
        <NavigationLinks
          authenticated={session !== null}
          creatorRegistered={creatorRegistered}
          mobile
        />
      )}
    </>
  )
}
