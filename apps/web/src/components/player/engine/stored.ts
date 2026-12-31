/**
 * 시청자의 재생 설정. 저장소를 막아 둔 브라우저에서는 읽기만 해도 오류가 나는데,
 * 그 때문에 영상이 멈추면 안 된다. 못 읽으면 처음 온 사람으로 본다.
 */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    return
  }
}

export function readStoredNumber(
  key: string,
  min: number,
  max: number,
): number | null {
  // `Number(null)` 은 0 이다. 저장된 적이 없는 것과 0 을 고른 것은 다르다.
  const stored = readStored(key)
  if (stored === null || stored === '') return null
  const value = Number(stored)
  return Number.isFinite(value) && value >= min && value <= max ? value : null
}
