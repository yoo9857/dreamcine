import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { playStoreClient, serviceAssertion } from './play-store-client'

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
})
const settings = (account: string) => ({
  packageName: 'kr.signpost.ilog',
  accountEmail: account,
  privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
})
const requests = vi.fn<(url: string, init: RequestInit) => Response>()

beforeEach(() => {
  requests.mockReset()
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    Promise.resolve(
      url.startsWith('https://oauth2.googleapis.com')
        ? Response.json({ access_token: 'ticket', expires_in: 3600 })
        : requests(url, init),
    ),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('playStoreClient', () => {
  it('signs in as the service account', () => {
    const [head = '', body = '', signature = ''] = serviceAssertion(
      settings('a@test'),
      new Date('2027-01-01T00:00:00Z'),
    ).split('.')
    expect(
      verify(
        'RSA-SHA256',
        Buffer.from(`${head}.${body}`),
        createPublicKey(publicKey.export({ type: 'spki', format: 'pem' })),
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true)
    expect(JSON.parse(Buffer.from(body, 'base64url').toString())).toMatchObject(
      {
        iss: 'a@test',
        scope: 'https://www.googleapis.com/auth/androidpublisher',
      },
    )
  })

  it('asks about one token and acknowledges it', async () => {
    requests.mockImplementation(() => Response.json({ ok: true }))
    await playStoreClient.read(settings('b@test'), 'a/b')
    await playStoreClient.acknowledge(settings('b@test'), 'vip', 'a/b')
    const base =
      'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/kr.signpost.ilog/purchases'
    expect(
      requests.mock.calls.map(([url, init]) => [init.method, url]),
    ).toEqual([
      ['GET', `${base}/subscriptionsv2/tokens/a%2Fb`],
      ['POST', `${base}/subscriptions/vip/tokens/a%2Fb:acknowledge`],
    ])
    expect(requests.mock.calls[0]?.[1].headers).toMatchObject({
      authorization: 'Bearer ticket',
    })
  })

  it('tells an unknown token apart from an outage', async () => {
    requests.mockImplementation(() => new Response('', { status: 410 }))
    await expect(
      playStoreClient.read(settings('c@test'), 'old'),
    ).resolves.toBeNull()
    requests.mockImplementation(() => new Response('', { status: 503 }))
    await expect(
      playStoreClient.read(settings('c@test'), 'any'),
    ).rejects.toMatchObject({ detail: { reason: 'play-read-503' } })
    requests.mockImplementation(() => {
      throw new Error('offline')
    })
    await expect(
      playStoreClient.read(settings('c@test'), 'any'),
    ).rejects.toMatchObject({ code: 'E_INTERNAL' })
  })
})
