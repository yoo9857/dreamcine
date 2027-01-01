import {
  enqueue as enqueueJob,
  QUEUE,
  retryJob as retryQueuedJob,
} from '@aidream/queue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { enqueue, retryJob } from './enqueue.js'
import { runWithRequestContext } from './request-context.js'

vi.mock('@aidream/queue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@aidream/queue')>()),
  enqueue: vi.fn().mockResolvedValue(undefined),
  retryJob: vi.fn().mockResolvedValue(undefined),
}))

describe('request-aware enqueue', () => {
  it('propagates the current request ID into the job payload', async () => {
    await runWithRequestContext(
      { requestId: 'req_123', method: 'POST', path: '/api/uploads' },
      () => enqueue(QUEUE.VIDEO_TRANSCODE, { assetId: 'asset_1' }),
    )

    expect(enqueueJob).toHaveBeenCalledWith(
      QUEUE.VIDEO_TRANSCODE,
      { assetId: 'asset_1', requestId: 'req_123' },
      undefined,
    )
  })

  it('does not invent a request ID outside an HTTP request', async () => {
    await enqueue(QUEUE.COUNTER_FLUSH, {})

    expect(enqueueJob).toHaveBeenLastCalledWith(
      QUEUE.COUNTER_FLUSH,
      {},
      undefined,
    )
  })
})

describe.each([
  {
    name: 'enqueue',
    send: vi.mocked(enqueueJob),
    run: () => enqueue(QUEUE.VIDEO_TRANSCODE, { assetId: 'asset_1' }),
  },
  {
    name: 'retryJob',
    send: vi.mocked(retryQueuedJob),
    run: () =>
      retryJob(QUEUE.VIDEO_TRANSCODE, 'asset_1', { assetId: 'asset_1' }),
  },
])('$name 의 대기 상한', ({ send, run }) => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('끝나면 타이머를 남기지 않고, 큐의 오류는 그대로 전한다', async () => {
    await run()
    send.mockRejectedValueOnce(new Error('OOM command not allowed'))
    await expect(run()).rejects.toThrow('OOM')

    expect(vi.getTimerCount()).toBe(0)
  })

  it('응답이 없으면 2초 뒤 E_QUEUE_UNAVAILABLE 로 끝난다', async () => {
    send.mockReturnValueOnce(new Promise<void>(() => undefined))
    let settled = false
    const result = run().finally(() => {
      settled = true
    })
    const assertion = expect(result).rejects.toMatchObject({
      code: 'E_QUEUE_UNAVAILABLE',
    })

    await vi.advanceTimersByTimeAsync(1_999)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await assertion
  })

  it('늦게 온 실패가 처리되지 않은 거절로 새지 않는다', async () => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    let failLate: (error: Error) => void = () => undefined
    send.mockReturnValueOnce(
      new Promise<void>((_resolve, reject) => {
        failLate = reject
      }),
    )
    const assertion = expect(run()).rejects.toMatchObject({
      code: 'E_QUEUE_UNAVAILABLE',
    })
    await vi.advanceTimersByTimeAsync(2_000)
    await assertion

    failLate(new Error('late'))
    vi.useRealTimers()
    await new Promise((resolve) => setTimeout(resolve, 20))
    process.off('unhandledRejection', unhandled)
    expect(unhandled).not.toHaveBeenCalled()
  })
})
