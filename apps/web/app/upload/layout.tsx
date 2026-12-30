import { can } from '@aidream/core'
import type { ReactNode } from 'react'

import { getServerSession } from '@/src/auth/server-session'
import { StudioShell } from '@/src/components/studio/StudioShell'

// 스튜디오와 같은 틀이다. 순서는 `(studio)/layout.tsx` 와 같아야 한다.
import '@/src/styles/studio/shell.css'
import '@/src/styles/studio/media.css'

/**
 * 올리기는 스튜디오 안에서 한다. 다만 `(studio)` 의 권한 경계 밖에 둔다 —
 * 첫 영상을 올리는 사람은 아직 크리에이터가 아니다.
 */
export default async function UploadLayout({
  children,
}: {
  readonly children: ReactNode
}): Promise<ReactNode> {
  const session = await getServerSession()
  // 로그인으로 보내는 일은 화면이 한다.
  if (session === null) return children
  const { displayName, emailVerified, handle, role, status } = session.user
  return (
    <StudioShell
      displayName={displayName}
      handle={handle}
      creator={can(
        { id: session.userId, role, status, emailVerified },
        'series.create',
      )}
    >
      {children}
    </StudioShell>
  )
}
