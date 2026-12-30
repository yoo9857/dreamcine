import type { UserRole } from '@aidream/core'

import { db } from '../client.js'
import { executeDb } from '../errors.js'

/**
 * 시청자 계정을 크리에이터로 바꾼다. 바꿀 수 없으면 지금 역할을 돌려준다.
 *
 * 관리자가 `VIEWER` 로 내린 계정은 바꾸지 않는다. 강등은 `VIEWER` 로 하므로
 * (`GRANTABLE_ROLES` 주석) 그대로 두면 다시 올리기만 해도 권한이 살아난다.
 *
 * `setUserRoleForAdmin` 과 달리 세션을 지우지 않는다. 본인이 방금 누른
 * 동작이고, 역할은 요청마다 DB 에서 읽는다.
 */
export function startCreatingAsMember(userId: string): Promise<UserRole> {
  return executeDb(() =>
    db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "user" WHERE id = ${userId} FOR UPDATE`
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          role: true,
          status: true,
          email: true,
          emailVerified: true,
          deletedAt: true,
        },
      })
      if (
        user.role !== 'VIEWER' ||
        user.status !== 'ACTIVE' ||
        user.emailVerified === null ||
        user.deletedAt !== null
      ) {
        return user.role
      }
      const demoted = await tx.roleGrant.findFirst({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { toRole: true },
      })
      if (demoted?.toRole === 'VIEWER') return user.role

      await tx.user.update({
        where: { id: userId },
        data: { role: 'CREATOR', roleGrantedAt: new Date() },
      })
      await tx.roleGrant.create({
        data: {
          userId,
          fromRole: 'VIEWER',
          toRole: 'CREATOR',
          reason: '첫 영상 업로드',
        },
      })
      await tx.authAuditLog.create({
        data: {
          userId,
          email: user.email,
          kind: 'ROLE_CHANGED',
          detail: 'VIEWER -> CREATOR: 첫 영상 업로드',
        },
      })
      return 'CREATOR'
    }),
  )
}
