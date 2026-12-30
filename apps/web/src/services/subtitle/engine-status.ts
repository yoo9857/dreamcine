import { LIMITS } from '@aidream/core'

import { getLogger } from '@/src/lib/logger'
import { getRedis } from '@/src/lib/redis'

const SEEN_KEY = 'subtitle:engine:seen'

/** 엔진이 일감을 물을 때마다 살아 있다고 적어 둔다. */
export async function markEngineSeen(): Promise<void> {
  try {
    await getRedis().set(SEEN_KEY, '1', LIMITS.SUBTITLE_ENGINE_STALE_SEC)
  } catch (error: unknown) {
    getLogger().warn({ err: error }, 'subtitle engine heartbeat not stored')
  }
}

/** 확인할 수 없으면 null. 모르는 것을 "꺼짐" 으로 보여주지 않는다. */
export async function isEngineOnline(): Promise<boolean | null> {
  try {
    return (await getRedis().get(SEEN_KEY)) !== null
  } catch (error: unknown) {
    getLogger().warn({ err: error }, 'subtitle engine heartbeat unreadable')
    return null
  }
}
