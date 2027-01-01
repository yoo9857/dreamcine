import { AppError } from '@aidream/core'
import {
  enqueue as enqueueJob,
  retryJob as retryQueuedJob,
  type DefinedQueue,
  type EnqueueOptions,
  type JobPayload,
} from '@aidream/queue'

import { getRequestContext } from './request-context.js'

/**
 * 요청 하나가 큐를 기다리는 시간의 상한.
 *
 * BullMQ 연결은 재시도 상한이 없어 (`maxRetriesPerRequest: null`) Redis 가
 * 꺼져 있으면 발행이 **영원히 끝나지 않는다.** 워커에는 맞는 동작이지만 웹
 * 요청은 이미 DB 를 바꿔 놓고도 사용자에게 답하지 못한다.
 */
const QUEUE_WAIT_MS = 2_000

/**
 * 기다리기만 그만둔다. 보낸 명령은 연결이 돌아오면 그대로 나가므로 짧은
 * 장애에서는 알림과 정리 작업이 늦게라도 처리된다. `jobId` 가 중복을 막는다.
 */
async function withinQueueWait(work: Promise<void>): Promise<void> {
  let timer: NodeJS.Timeout | undefined
  const expired = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new AppError('E_QUEUE_UNAVAILABLE', { reason: 'timeout' }))
    }, QUEUE_WAIT_MS)
  })
  try {
    await Promise.race([work, expired])
  } finally {
    clearTimeout(timer)
  }
}

/** Carries the current HTTP request ID into asynchronously processed work. */
export function enqueue<Q extends DefinedQueue>(
  name: Q,
  payload: JobPayload<Q>,
  options?: EnqueueOptions,
): Promise<void> {
  const requestId = getRequestContext()?.requestId
  const tracedPayload = {
    ...payload,
    ...(requestId === undefined ? {} : { requestId }),
  } as JobPayload<Q>
  return withinQueueWait(enqueueJob(name, tracedPayload, options))
}

export function retryJob<Q extends DefinedQueue>(
  name: Q,
  jobId: string,
  payload: JobPayload<Q>,
): Promise<void> {
  return withinQueueWait(retryQueuedJob(name, jobId, payload))
}
