import { randomUUID } from 'node:crypto'
import { connect, createServer, type AddressInfo, type Server } from 'node:net'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

/**
 * 꺼진 Redis 를 실제 BullMQ 연결로 확인한다. 앞 검사는 Redis 가 필요 없고, 뒤
 * 검사는 실제 Redis 앞의 문을 나중에 열어 "살아나면 전달되는가" 를 본다.
 */
const realRedisUrl = process.env.REDIS_URL
const skipRecovery = realRedisUrl === undefined && process.env.CI === undefined

const assetId = `asset-${randomUUID()}`
const jobId = `episode-media-delete-${assetId}`

let port = 0
let gate: Server | undefined
let enqueue: typeof import('./enqueue').enqueue
let queue: typeof import('@aidream/queue')

beforeAll(async () => {
  const probe = createServer()
  await new Promise<void>((resolve) => {
    probe.listen(0, '127.0.0.1', resolve)
  })
  port = (probe.address() as AddressInfo).port
  await new Promise((resolve) => probe.close(resolve))

  vi.stubEnv('REDIS_URL', `redis://127.0.0.1:${String(port)}`)
  queue = await import('@aidream/queue')
  enqueue = (await import('./enqueue')).enqueue
  // BullMQ 는 연결 오류를 이벤트로 알린다. 듣는 곳이 없으면 콘솔을 채운다.
  queue.getQueue(queue.QUEUE.EPISODE_MEDIA_DELETE).on('error', () => undefined)
})

afterAll(async () => {
  vi.unstubAllEnvs()
  if (gate === undefined) return
  await queue.closeQueues()
  gate.close()
})

describe('꺼진 Redis', () => {
  it('끝없이 기다리지 않고 답한다', async () => {
    const startedAt = Date.now()

    await expect(
      enqueue(queue.QUEUE.EPISODE_MEDIA_DELETE, { assetId }, { jobId }),
    ).rejects.toMatchObject({ code: 'E_QUEUE_UNAVAILABLE' })

    expect(Date.now() - startedAt).toBeLessThan(4_000)
  })

  it.skipIf(skipRecovery)(
    'Redis 가 돌아오면 보낸 작업이 전달된다',
    async () => {
      const real = new URL(realRedisUrl ?? 'redis://127.0.0.1:6379')
      const opened = createServer((client) => {
        const upstream = connect(Number(real.port || 6379), real.hostname)
        client.pipe(upstream).pipe(client)
        client.on('error', () => upstream.destroy())
        upstream.on('error', () => client.destroy())
      })
      gate = opened
      await new Promise<void>((resolve) => {
        opened.listen(port, '127.0.0.1', resolve)
      })

      const target = queue.getQueue(queue.QUEUE.EPISODE_MEDIA_DELETE)
      await vi.waitFor(
        async () => {
          const job = await target.getJob(jobId)
          expect(job?.data).toEqual({ assetId })
        },
        { timeout: 15_000, interval: 200 },
      )
      await target.remove(jobId)
    },
    20_000,
  )
})
