/**
 * X.509 인증서에 들어 있는 확장의 OID 목록.
 *
 * `node:crypto` 는 임의의 확장을 읽어 주지 않는다. 바이트를 통째로 뒤져 찾으면
 * 공개키 같은 다른 자리에 같은 바이트를 심은 인증서를 구별하지 못하므로, DER
 * 구조를 따라 확장 자리만 읽는다.
 */
interface DerValue {
  readonly tag: number
  readonly content: Buffer
}

const TAG_OID = 0x06
const TAG_SEQUENCE = 0x30
/** TBSCertificate 의 `[3] EXPLICIT Extensions`. (RFC 5280 §4.1) */
const TAG_EXTENSIONS = 0xa3

function children(content: Buffer): DerValue[] {
  const values: DerValue[] = []
  let at = 0
  while (at < content.length) {
    const tag = content.readUInt8(at)
    let length = content.readUInt8(at + 1)
    let start = at + 2
    if (length >= 0x80) {
      const size = length & 0x7f
      if (size === 0 || size > 4) throw new RangeError('DER length')
      length = content.readUIntBE(start, size)
      start += size
    }
    const end = start + length
    if (end > content.length) throw new RangeError('DER value is truncated')
    values.push({ tag, content: content.subarray(start, end) })
    at = end
  }
  return values
}

function decodeOid(content: Buffer): string {
  const parts: number[] = []
  let value = 0
  for (const byte of content) {
    value = value * 128 + (byte & 0x7f)
    if (byte < 0x80) {
      parts.push(value)
      value = 0
    }
  }
  const [head = 0, ...rest] = parts
  const first = Math.min(2, Math.floor(head / 40))
  return [first, head - first * 40, ...rest].join('.')
}

export function certificateExtensionOids(der: Buffer): ReadonlySet<string> {
  const certificate = children(der)[0]
  const body = certificate && children(certificate.content)[0]
  const wrapper =
    body && children(body.content).find((item) => item.tag === TAG_EXTENSIONS)
  const list = wrapper && children(wrapper.content)[0]
  const oids = new Set<string>()
  if (list?.tag !== TAG_SEQUENCE) return oids
  for (const extension of children(list.content)) {
    const id = children(extension.content)[0]
    if (id?.tag === TAG_OID) oids.add(decodeOid(id.content))
  }
  return oids
}
