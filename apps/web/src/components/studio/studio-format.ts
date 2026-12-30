/** 서버와 브라우저가 같은 글자를 그리도록 시간대를 고정한다. */
const DAY = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
})
const DAY_TIME = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function dayLabel(value: string): string {
  return DAY.format(new Date(value))
}

export function dayTimeLabel(value: string): string {
  return DAY_TIME.format(new Date(value))
}

export function countLabel(value: string | number): string {
  return new Intl.NumberFormat('ko-KR').format(BigInt(value))
}

export function lengthLabel(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = String(Math.floor(seconds % 60)).padStart(2, '0')
  return hours === 0
    ? `${String(minutes)}:${rest}`
    : `${String(hours)}:${String(minutes).padStart(2, '0')}:${rest}`
}
