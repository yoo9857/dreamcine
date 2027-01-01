import { generateKeyPairSync, verify } from 'node:crypto'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  appleClientSecret,
  appleIssuer,
  exchangeAppleCode,
  revokeAppleToken,
} from './apple.js'

const keys = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const PEM = keys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()

beforeEach(() => {
  vi.stubEnv('APPLE_SIGN_IN_CLIENT_ID', 'kr.signpost.ilog')
  vi.stubEnv('APPLE_TEAM_ID', 'TEAM')
  vi.stubEnv('APPLE_SIGN_IN_KEY_ID', 'KEY')
  vi.stubEnv('APPLE_SIGN_IN_PRIVATE_KEY', PEM.replaceAll('\n', '\\n'))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('apple sign-in configuration', () => {
  it('is off until a client id is configured', () => {
    expect(appleIssuer()?.audiences).toEqual(['kr.signpost.ilog'])
    vi.stubEnv('APPLE_SIGN_IN_CLIENT_ID', '')
    expect(appleIssuer()).toBeNull()
  })

  it('signs a client secret Apple can verify', () => {
    const secret = appleClientSecret(
      {
        clientId: 'kr.signpost.ilog',
        teamId: 'TEAM',
        keyId: 'KEY',
        privateKey: PEM,
      },
      new Date('2026-12-31T00:00:00.000Z'),
    )
    const [head = '', payload = '', signature = ''] = secret.split('.')
    expect(
      verify(
        'sha256',
        Buffer.from(`${head}.${payload}`),
        { key: keys.publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true)
    expect(
      JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
    ).toMatchObject({
      iss: 'TEAM',
      sub: 'kr.signpost.ilog',
      aud: 'https://appleid.apple.com',
    })
  })
})

describe('apple token lifecycle', () => {
  it('exchanges the one-time code for a refresh token', async () => {
    const request = vi
      .fn()
      .mockResolvedValue(Response.json({ refresh_token: 'refresh-1' }))
    vi.stubGlobal('fetch', request)
    await expect(exchangeAppleCode('code-1')).resolves.toBe('refresh-1')
    expect(request).toHaveBeenCalledWith(
      'https://appleid.apple.com/auth/token',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('skips the exchange when no key is registered', async () => {
    vi.stubEnv('APPLE_SIGN_IN_KEY_ID', '')
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    await expect(exchangeAppleCode('code-1')).resolves.toBeNull()
    expect(request).not.toHaveBeenCalled()
  })

  it('reports a refused revocation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 400 })),
    )
    await expect(revokeAppleToken('refresh-1')).rejects.toMatchObject({
      code: 'E_AUTH_OAUTH_FAILED',
    })
  })
})
