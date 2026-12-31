import { AppError } from '@aidream/core'

import { getLogger } from './logger'

/**
 * 밖에서 온 서명을 거절한 이유를 남긴다. 응답에는 싣지 않으므로 여기서 적지 않으면
 * 결제했는데 VIP 가 켜지지 않는 회원을 도울 단서가 없다.
 */
export async function logRejection<T>(
  message: string,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation()
  } catch (error: unknown) {
    if (error instanceof AppError && error.code === 'E_VALIDATION') {
      getLogger().warn({ reason: error.detail?.reason }, message)
    }
    throw error
  }
}
