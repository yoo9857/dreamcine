export function clock(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const rest = String(safe % 60).padStart(2, '0')
  return hours > 0
    ? `${String(hours)}:${String(minutes).padStart(2, '0')}:${rest}`
    : `${String(minutes)}:${rest}`
}

/** 화면 낭독기가 '일 콜론 이십삼' 으로 읽지 않게 말로 풀어 준다. */
export function spokenClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const parts = [
    [Math.floor(safe / 3600), '시간'],
    [Math.floor((safe % 3600) / 60), '분'],
    [safe % 60, '초'],
  ] as const
  const words = parts.filter(([value]) => value > 0)
  return words.length === 0
    ? '0초'
    : words.map(([value, unit]) => `${String(value)}${unit}`).join(' ')
}
