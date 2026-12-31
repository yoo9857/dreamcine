import {
  X509Certificate,
  generateKeyPairSync,
  sign,
  type KeyObject,
} from 'node:crypto'

import {
  APPLE_INTERMEDIATE_OID,
  APP_STORE_SIGNING_OID,
} from '@/src/services/membership/app-store-jws'

/**
 * App Store 서명을 흉내 내는 시험용 인증서 줄. 진짜와 구조가 같고 최상위만 다르다.
 * 잘못 이은 줄이나 용도가 다른 인증서도 만들 수 있어 거절을 시험할 수 있다.
 */
export interface TestCertificate {
  readonly certificate: X509Certificate
  readonly privateKey: KeyObject
  readonly name: string
}

interface CertificateOptions {
  readonly name: string
  readonly issuer?: TestCertificate
  readonly isAuthority: boolean
  readonly extensions?: readonly string[]
  readonly validFrom?: Date
  readonly validTo?: Date
}

function der(tag: number, ...parts: readonly Buffer[]): Buffer {
  const content = Buffer.concat(parts)
  const { length } = content
  const size =
    length < 0x80
      ? Buffer.from([length])
      : length < 0x100
        ? Buffer.from([0x81, length])
        : Buffer.from([0x82, length >> 8, length & 0xff])
  return Buffer.concat([Buffer.from([tag]), size, content])
}

const sequence = (...parts: readonly Buffer[]): Buffer => der(0x30, ...parts)

function oid(text: string): Buffer {
  const [first = 0, second = 0, ...rest] = text.split('.').map(Number)
  const bytes = [first * 40 + second, ...rest].flatMap((value) => {
    const groups = [value & 0x7f]
    for (let left = value >> 7; left > 0; left >>= 7) {
      groups.unshift((left & 0x7f) | 0x80)
    }
    return groups
  })
  return der(0x06, Buffer.from(bytes))
}

function commonName(name: string): Buffer {
  return sequence(
    der(0x31, sequence(oid('2.5.4.3'), der(0x0c, Buffer.from(name)))),
  )
}

function time(date: Date): Buffer {
  const text = date.toISOString().replace(/[-:T]|\.\d+/gu, '')
  return der(0x18, Buffer.from(text))
}

function extension(id: string, value: Buffer): Buffer {
  return sequence(oid(id), der(0x04, value))
}

let serial = 1

export function testCertificate(options: CertificateOptions): TestCertificate {
  const { publicKey, privateKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  })
  const algorithm = sequence(oid('1.2.840.10045.4.3.2'))
  serial += 1
  const body = sequence(
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, Buffer.from([serial])),
    algorithm,
    commonName(options.issuer?.name ?? options.name),
    sequence(
      time(options.validFrom ?? new Date('2026-01-01T00:00:00.000Z')),
      time(options.validTo ?? new Date('2036-01-01T00:00:00.000Z')),
    ),
    commonName(options.name),
    publicKey.export({ type: 'spki', format: 'der' }),
    der(
      0xa3,
      sequence(
        extension(
          '2.5.29.19',
          options.isAuthority
            ? sequence(der(0x01, Buffer.from([0xff])))
            : sequence(),
        ),
        ...(options.extensions ?? []).map((id) =>
          extension(id, der(0x05, Buffer.alloc(0))),
        ),
      ),
    ),
  )
  const signature = sign(
    'sha256',
    body,
    options.issuer?.privateKey ?? privateKey,
  )
  return {
    certificate: new X509Certificate(
      sequence(body, algorithm, der(0x03, Buffer.from([0]), signature)),
    ),
    privateKey,
    name: options.name,
  }
}

export interface TestChain {
  readonly root: TestCertificate
  readonly intermediate: TestCertificate
  readonly leaf: TestCertificate
}

export function testChain(
  overrides: {
    readonly leafExtensions?: readonly string[]
    readonly intermediateExtensions?: readonly string[]
    readonly leafValidTo?: Date
  } = {},
): TestChain {
  const root = testCertificate({ name: 'Test Root', isAuthority: true })
  const intermediate = testCertificate({
    name: 'Test Intermediate',
    issuer: root,
    isAuthority: true,
    extensions: overrides.intermediateExtensions ?? [APPLE_INTERMEDIATE_OID],
  })
  const leaf = testCertificate({
    name: 'Test Signing',
    issuer: intermediate,
    isAuthority: false,
    extensions: overrides.leafExtensions ?? [APP_STORE_SIGNING_OID],
    ...(overrides.leafValidTo === undefined
      ? {}
      : { validTo: overrides.leafValidTo }),
  })
  return { root, intermediate, leaf }
}

export function signJws(
  payload: unknown,
  chain: TestChain,
  key: KeyObject = chain.leaf.privateKey,
): string {
  const encode = (value: unknown): string =>
    Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsigned = `${encode({
    alg: 'ES256',
    x5c: [chain.leaf, chain.intermediate, chain.root].map((item) =>
      item.certificate.raw.toString('base64'),
    ),
  })}.${encode(payload)}`
  const signature = sign('sha256', Buffer.from(unsigned), {
    key,
    dsaEncoding: 'ieee-p1363',
  })
  return `${unsigned}.${signature.toString('base64url')}`
}
