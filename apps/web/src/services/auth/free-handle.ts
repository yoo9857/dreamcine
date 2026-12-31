import { randomInt } from 'node:crypto'

import { HANDLE_MAX_LEN, HandleSchema, RESERVED_HANDLES } from '@aidream/core'
import { findTakenHandles } from '@aidream/db'

export interface FreeHandle {
  /** 지금 가입에 쓸 수 있는 아이디. */
  readonly handle: string
  /** 요청한 아이디를 그대로 쓸 수 있는가. */
  readonly available: boolean
}

const RESERVED: ReadonlySet<string> = new Set(RESERVED_HANDLES)
const FALLBACK_BASE = 'user'

function numbered(base: string, suffix: number): string {
  const digits = String(suffix)
  return base.slice(0, HANDLE_MAX_LEN - digits.length) + digits
}

/**
 * 원하는 아이디가 비어 있으면 그대로, 아니면 숫자를 붙여 비어 있는 것을 준다.
 *
 * 확인과 가입 사이에 누가 먼저 가져갈 수 있다. 최종 판정은 DB 유니크 제약이
 * 하고, 여기는 가입 화면이 미리 보여 줄 값을 고르는 일만 한다.
 */
export async function findFreeHandle(wanted: string): Promise<FreeHandle> {
  const cleaned = wanted
    .toLowerCase()
    .replace(/[^a-z0-9_]/gu, '')
    .slice(0, HANDLE_MAX_LEN)
  const base = cleaned === '' || RESERVED.has(cleaned) ? FALLBACK_BASE : cleaned

  const candidates = [
    ...(base === wanted ? [base] : []),
    // 'user2' 는 순번처럼 읽힌다. 재료가 없을 때는 바로 긴 숫자를 붙인다.
    ...(base === FALLBACK_BASE
      ? []
      : [2, 3, 4, 5, 6, 7, 8, 9].map((n) => numbered(base, n))),
    ...Array.from({ length: 6 }, () => numbered(base, randomInt(1000, 100000))),
  ].filter((candidate) => HandleSchema.safeParse(candidate).success)

  const taken = new Set(await findTakenHandles(candidates))
  const handle =
    candidates.find((candidate) => !taken.has(candidate)) ??
    numbered(base, randomInt(1_000_000, 100_000_000))
  return { handle, available: handle === wanted }
}
