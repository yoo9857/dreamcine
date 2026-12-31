import { describe, expect, it } from 'vitest'

import { testCertificate } from '@/src/test-support/app-store-chain'

import { certificateExtensionOids } from './certificate-extensions'

const PURPOSE = '1.2.840.113635.100.6.11.1'

describe('certificateExtensionOids', () => {
  it('lists the extensions of a certificate', () => {
    const { certificate } = testCertificate({
      name: 'Signing',
      isAuthority: false,
      extensions: [PURPOSE],
    })
    expect([...certificateExtensionOids(certificate.raw)]).toEqual([
      '2.5.29.19',
      PURPOSE,
    ])
  })

  it('does not mistake the same bytes elsewhere for an extension', () => {
    const planted = Buffer.from(
      '060a2a864886f7636406 0b01'.replace(' ', ''),
      'hex',
    )
    const { certificate } = testCertificate({
      name: planted.toString('latin1'),
      isAuthority: false,
    })
    expect(certificateExtensionOids(certificate.raw).has(PURPOSE)).toBe(false)
  })

  it('refuses bytes that are cut short', () => {
    const { certificate } = testCertificate({ name: 'Cut', isAuthority: false })
    expect(() =>
      certificateExtensionOids(certificate.raw.subarray(0, 40)),
    ).toThrow(RangeError)
  })
})
