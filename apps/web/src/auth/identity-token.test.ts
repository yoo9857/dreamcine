import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto'

import { describe, expect, it, vi } from 'vitest'

import {
  hashNonce,
  verifyIdentityToken,
  verifyServiceToken,
} from './identity-token.js'

const NOW = new Date('2026-12-31T00:00:00.000Z')
const NOW_SEC = NOW.getTime() / 1000
const NONCE = 'a-random-nonce-from-the-app'
const ISSUER = {
  issuers: ['https://appleid.apple.com'],
  audiences: ['kr.signpost.ilog', 'kr.signpost.ilog.ios'],
  keysUrl: 'https://keys.test',
}
const trusted = generateKeyPairSync('rsa', { modulusLength: 2048 })
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 })

function token(
  claims: Record<string, unknown> = {},
  header: Record<string, unknown> = {},
  key: KeyObject = trusted.privateKey,
): string {
  const encode = (value: unknown): string =>
    Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsigned = `${encode({ alg: 'RS256', kid: 'k1', ...header })}.${encode({
    iss: 'https://appleid.apple.com',
    aud: 'kr.signpost.ilog',
    sub: 'apple-user-1',
    iat: NOW_SEC - 10,
    exp: NOW_SEC + 3600,
    nonce: hashNonce(NONCE),
    email: 'Viewer@Example.com',
    email_verified: 'true',
    ...claims,
  })}`
  return `${unsigned}.${sign('RSA-SHA256', Buffer.from(unsigned), key).toString('base64url')}`
}

const dependencies = {
  fetchKeys: vi.fn(() =>
    Promise.resolve([
      { ...trusted.publicKey.export({ format: 'jwk' }), kid: 'k1' },
    ]),
  ),
  now: () => NOW,
}

describe('verifyIdentityToken', () => {
  it('returns the identity the provider vouched for', async () => {
    await expect(
      verifyIdentityToken(token(), NONCE, ISSUER, dependencies),
    ).resolves.toEqual({
      subject: 'apple-user-1',
      email: 'viewer@example.com',
      emailVerified: true,
      hostedDomain: null,
    })
  })

  it('accepts either app and keeps the company domain', async () => {
    await expect(
      verifyIdentityToken(
        token({ aud: 'kr.signpost.ilog.ios', hd: 'signpost.test' }),
        NONCE,
        ISSUER,
        dependencies,
      ),
    ).resolves.toMatchObject({ hostedDomain: 'signpost.test' })
  })

  it.each([
    ['signature-invalid', token({}, {}, stranger.privateKey), NONCE],
    ['header-unsupported', token({}, { alg: 'none' }), NONCE],
    ['key-unknown', token({}, { kid: 'other' }), NONCE],
    ['audience-mismatch', token({ aud: 'com.other.app' }), NONCE],
    ['issuer-mismatch', token({ iss: 'https://evil.test' }), NONCE],
    ['token-expired', token({ exp: NOW_SEC - 120 }), NONCE],
    ['token-expired', token({ iat: NOW_SEC - 16 * 60 }), NONCE],
    ['token-expired', token({ iat: NOW_SEC + 600 }), NONCE],
    ['nonce-mismatch', token(), 'another-nonce-entirely'],
    ['claims-invalid', token({ nonce: undefined }), NONCE],
    ['token-malformed', 'not-a-token', NONCE],
    ['token-malformed', 'a.b.c', NONCE],
  ])('rejects with %s', async (reason, value, nonce) => {
    await expect(
      verifyIdentityToken(value, nonce, ISSUER, dependencies),
    ).rejects.toMatchObject({
      code: 'E_AUTH_OAUTH_FAILED',
      detail: { reason },
    })
  })
})

describe('verifyServiceToken', () => {
  it('needs no nonce and lives for an hour', async () => {
    await expect(
      verifyServiceToken(
        token({ nonce: undefined, iat: NOW_SEC - 50 * 60 }),
        ISSUER,
        dependencies,
      ),
    ).resolves.toMatchObject({ email: 'viewer@example.com' })
  })

  it.each([
    ['token-expired', token({ iat: NOW_SEC - 62 * 60 })],
    ['audience-mismatch', token({ aud: 'com.other.app' })],
    ['signature-invalid', token({}, {}, stranger.privateKey)],
  ])('rejects with %s', async (reason, value) => {
    await expect(
      verifyServiceToken(value, ISSUER, dependencies),
    ).rejects.toMatchObject({ detail: { reason } })
  })
})
