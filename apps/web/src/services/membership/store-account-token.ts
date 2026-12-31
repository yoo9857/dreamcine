import { createHash } from 'node:crypto'

/**
 * 구매할 때 App Store 거래에 새기는 값(`appAccountToken`). 회원 ID 에서 늘 같은
 * UUID 가 나오므로 따로 저장하지 않는다. 산 사람과 등록하는 사람이 같은지 본다.
 */
export function storeAccountToken(userId: string): string {
  const bytes = createHash('sha256')
    .update(`ilog:app-store-account:${userId}`)
    .digest()
    .subarray(0, 16)
  // RFC 9562 의 버전 8(직접 정한 방식)과 변형 비트.
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x80, 6)
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8)
  const hex = bytes.toString('hex')
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-')
}
