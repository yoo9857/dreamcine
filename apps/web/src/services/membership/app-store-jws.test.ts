import { X509Certificate } from 'node:crypto'

import { AppError } from '@aidream/core'
import { describe, expect, it } from 'vitest'

import {
  signJws,
  testCertificate,
  testChain,
  type TestChain,
} from '@/src/test-support/app-store-chain'

import { APP_STORE_SIGNING_OID, verifyAppStoreJws } from './app-store-jws'

const NOW = new Date('2026-12-31T00:00:00.000Z')
const PAYLOAD = { signedDate: NOW.getTime(), productId: 'vip' }

function trust(chain: TestChain): Parameters<typeof verifyAppStoreJws>[1] {
  return {
    rootFingerprint: chain.root.certificate.fingerprint256,
    now: () => NOW,
  }
}

function reasonOf(run: () => unknown): unknown {
  try {
    run()
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(AppError)
    if (!(error instanceof AppError)) throw error
    expect(error.code).toBe('E_VALIDATION')
    return error.detail?.reason
  }
  throw new Error('거절되지 않았다')
}

describe('verifyAppStoreJws', () => {
  it('reads a payload signed by the trusted chain', () => {
    const chain = testChain()
    expect(verifyAppStoreJws(signJws(PAYLOAD, chain), trust(chain))).toEqual(
      PAYLOAD,
    )
  })

  it('trusts only the real Apple root by default', () => {
    expect(
      reasonOf(() => verifyAppStoreJws(signJws(PAYLOAD, testChain()))),
    ).toBe('store-root-unknown')
  })

  it('rejects a payload changed after signing', () => {
    const chain = testChain()
    const [head, , signature] = signJws(PAYLOAD, chain).split('.')
    const forged = Buffer.from(
      JSON.stringify({ ...PAYLOAD, productId: 'other' }),
    ).toString('base64url')
    expect(
      reasonOf(() =>
        verifyAppStoreJws([head, forged, signature].join('.'), trust(chain)),
      ),
    ).toBe('store-signature-invalid')
  })

  it('rejects a signature made with another key', () => {
    const chain = testChain()
    const jws = signJws(PAYLOAD, chain, testChain().leaf.privateKey)
    expect(reasonOf(() => verifyAppStoreJws(jws, trust(chain)))).toBe(
      'store-signature-invalid',
    )
  })

  it('rejects a leaf hung under somebody else’s root', () => {
    const chain = testChain()
    const mixed = { ...testChain(), root: chain.root }
    expect(
      reasonOf(() => verifyAppStoreJws(signJws(PAYLOAD, mixed), trust(chain))),
    ).toBe('store-chain-broken')
  })

  it('rejects a certificate that is not an authority in the middle', () => {
    const base = testChain()
    const intermediate = testCertificate({
      name: 'Plain Developer',
      issuer: base.root,
      isAuthority: false,
    })
    const leaf = testCertificate({
      name: 'Self Made',
      issuer: intermediate,
      isAuthority: false,
      extensions: [APP_STORE_SIGNING_OID],
    })
    const chain = { root: base.root, intermediate, leaf }
    expect(
      reasonOf(() => verifyAppStoreJws(signJws(PAYLOAD, chain), trust(chain))),
    ).toBe('store-chain-broken')
  })

  it.each([
    ['leaf', { leafExtensions: ['1.2.840.113635.100.6.1.2'] }],
    ['intermediate', { intermediateExtensions: [] }],
  ])('rejects a %s certificate issued for another purpose', (_name, over) => {
    const chain = testChain(over)
    expect(
      reasonOf(() => verifyAppStoreJws(signJws(PAYLOAD, chain), trust(chain))),
    ).toBe('store-certificate-purpose')
  })

  it('checks the certificate at signing time, not at arrival', () => {
    const chain = testChain({ leafValidTo: new Date('2026-06-01T00:00:00Z') })
    const early = { ...PAYLOAD, signedDate: Date.parse('2026-05-01T00:00:00Z') }
    expect(verifyAppStoreJws(signJws(early, chain), trust(chain))).toEqual(
      early,
    )
    expect(
      reasonOf(() => verifyAppStoreJws(signJws(PAYLOAD, chain), trust(chain))),
    ).toBe('store-certificate-expired')
  })

  it('rejects a payload signed in the future or without a date', () => {
    const chain = testChain()
    const later = { signedDate: NOW.getTime() + 60 * 60 * 1000 }
    expect(
      reasonOf(() => verifyAppStoreJws(signJws(later, chain), trust(chain))),
    ).toBe('store-signed-in-future')
    expect(
      reasonOf(() => verifyAppStoreJws(signJws({}, chain), trust(chain))),
    ).toBe('store-payload-invalid')
  })

  it.each(['', 'a.b', 'a.b.c', 'a.b.c.d', 'e30.e30.e30'])(
    'rejects text that is not a signed payload: %s',
    (text) => {
      expect(reasonOf(() => verifyAppStoreJws(text))).toMatch(/^store-/u)
    },
  )

  it('refuses unsigned and symmetric algorithms', () => {
    const chain = testChain()
    const [, body, signature] = signJws(PAYLOAD, chain).split('.')
    for (const alg of ['none', 'HS256', 'RS256']) {
      const head = Buffer.from(
        JSON.stringify({
          alg,
          x5c: [chain.leaf, chain.intermediate, chain.root].map((item) =>
            item.certificate.raw.toString('base64'),
          ),
        }),
      ).toString('base64url')
      expect(
        reasonOf(() =>
          verifyAppStoreJws([head, body, signature].join('.'), trust(chain)),
        ),
      ).toBe('store-header-unsupported')
    }
  })

  it('builds certificates that node can read', () => {
    expect(testChain().leaf.certificate).toBeInstanceOf(X509Certificate)
  })
})
