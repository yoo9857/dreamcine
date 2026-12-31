import { X509Certificate, verify } from 'node:crypto'

import { AppError } from '@aidream/core'
import { z } from 'zod'

import { certificateExtensionOids } from '@/src/lib/certificate-extensions'

/**
 * App Store 가 서명한 JWS 검증. 기기의 거래와 서버 알림이 같은 형식이다.
 * https://developer.apple.com/documentation/appstoreserverapi/jwstransaction
 *
 * 헤더의 인증서 줄(`x5c`)이 Apple 의 최상위 인증서에서 끝나야 하고, 마지막
 * 인증서가 **App Store 영수증 서명용**이어야 한다. 용도를 보지 않으면 같은
 * 최상위 아래에서 발급된 개발자 인증서로도 거래를 지어낼 수 있다.
 */

/** Apple Root CA - G3. https://www.apple.com/certificateauthority/AppleRootCA-G3.cer (2039-04-30 까지) */
export const APPLE_ROOT_CA_G3_SHA256 =
  '63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79'
/** App Store 영수증 서명용 인증서에만 있는 확장. */
export const APP_STORE_SIGNING_OID = '1.2.840.113635.100.6.11.1'
/** Apple 의 개발자용 중간 인증서(WWDR)에만 있는 확장. */
export const APPLE_INTERMEDIATE_OID = '1.2.840.113635.100.6.2.1'

const CLOCK_SKEW_MS = 5 * 60 * 1000

const HeaderSchema = z.object({
  alg: z.literal('ES256'),
  x5c: z.array(z.string().min(1).max(10_000)).length(3),
})

const SignedAtSchema = z.object({ signedDate: z.number().int().positive() })

function rejected(reason: string, cause?: unknown): AppError {
  return new AppError('E_VALIDATION', { reason: `store-${reason}` }, cause)
}

function decodeJson(part: string): unknown {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
  } catch (error: unknown) {
    throw rejected('malformed', error)
  }
}

function readCertificate(text: string): X509Certificate {
  try {
    return new X509Certificate(Buffer.from(text, 'base64'))
  } catch (error: unknown) {
    throw rejected('certificate-malformed', error)
  }
}

function hasExtension(certificate: X509Certificate, oid: string): boolean {
  try {
    return certificateExtensionOids(certificate.raw).has(oid)
  } catch (error: unknown) {
    throw rejected('certificate-malformed', error)
  }
}

function isValidAt(certificate: X509Certificate, time: number): boolean {
  return (
    Date.parse(certificate.validFrom) <= time &&
    time <= Date.parse(certificate.validTo)
  )
}

function isIssuedBy(child: X509Certificate, parent: X509Certificate): boolean {
  return child.checkIssued(parent) && child.verify(parent.publicKey)
}

export interface AppStoreTrust {
  readonly rootFingerprint: string
  readonly now: () => Date
}

/** 서명이 맞으면 내용을 준다. 내용의 모양은 부르는 쪽이 확인한다. */
export function verifyAppStoreJws(
  jws: string,
  trust: AppStoreTrust = {
    rootFingerprint: APPLE_ROOT_CA_G3_SHA256,
    now: () => new Date(),
  },
): unknown {
  const [head, body, signature, ...rest] = jws.split('.')
  if (
    head === undefined ||
    body === undefined ||
    signature === undefined ||
    rest.length > 0
  ) {
    throw rejected('malformed')
  }
  const header = HeaderSchema.safeParse(decodeJson(head))
  if (!header.success) throw rejected('header-unsupported', header.error)
  const [leaf, intermediate, root] = header.data.x5c.map(readCertificate)
  if (leaf === undefined || intermediate === undefined || root === undefined) {
    throw rejected('header-unsupported')
  }

  if (root.fingerprint256 !== trust.rootFingerprint) {
    throw rejected('root-unknown')
  }
  if (
    !intermediate.ca ||
    leaf.ca ||
    !isIssuedBy(intermediate, root) ||
    !isIssuedBy(leaf, intermediate)
  ) {
    throw rejected('chain-broken')
  }
  if (
    !hasExtension(leaf, APP_STORE_SIGNING_OID) ||
    !hasExtension(intermediate, APPLE_INTERMEDIATE_OID)
  ) {
    throw rejected('certificate-purpose')
  }

  const isSigned = verify(
    'sha256',
    Buffer.from(`${head}.${body}`),
    { key: leaf.publicKey, dsaEncoding: 'ieee-p1363' },
    Buffer.from(signature, 'base64url'),
  )
  if (!isSigned) throw rejected('signature-invalid')

  const payload = decodeJson(body)
  const signedAt = SignedAtSchema.safeParse(payload)
  if (!signedAt.success) throw rejected('payload-invalid', signedAt.error)
  const time = signedAt.data.signedDate
  if (time > trust.now().getTime() + CLOCK_SKEW_MS) {
    throw rejected('signed-in-future')
  }
  // 거래는 서명한 뒤 오래 지나 올 수 있다. 인증서는 서명한 때에 유효했으면 된다.
  if (![leaf, intermediate, root].every((item) => isValidAt(item, time))) {
    throw rejected('certificate-expired')
  }
  return payload
}
