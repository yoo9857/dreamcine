import type { UserRole } from '@aidream/core'
import { startCreatingAsMember } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

/**
 * 올리기를 시작하는 사람의 역할. 시청자면 여기서 크리에이터가 된다.
 *
 * 권한 판정은 하지 않는다. 바뀐 역할을 돌려줄 뿐이고, 올려도 되는지는
 * 호출자가 `can()` 으로 묻는다.
 */
export function startCreating(session: RouteSession): Promise<UserRole> {
  if (session.user.role !== 'VIEWER' || !session.user.emailVerified) {
    return Promise.resolve(session.user.role)
  }
  return startCreatingAsMember(session.userId)
}
