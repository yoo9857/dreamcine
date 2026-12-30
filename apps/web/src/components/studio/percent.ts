export function percent(numerator: number, denominator: number): string {
  if (denominator <= 0) return '—'
  return `${String(Math.min(999, Math.round((numerator / denominator) * 100)))}%`
}
