/** 재생 막대 위에 보여 줄 장면 한 칸. 큰 그림 한 장에서 잘라 쓴다. */
export interface SeekFrame {
  readonly startSec: number
  readonly endSec: number
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

function vttTime(value: string): number {
  const [hours = 0, minutes = 0, seconds = 0] = value.split(':').map(Number)
  return hours * 3600 + minutes * 60 + seconds
}

export function parseSeekFrames(vtt: string): readonly SeekFrame[] {
  const pattern =
    /(\d{2}:\d{2}:\d{2}\.\d{3})\s+-->\s+(\d{2}:\d{2}:\d{2}\.\d{3})[\s\S]*?#xywh=(\d+),(\d+),(\d+),(\d+)/gu
  return [...vtt.matchAll(pattern)].map(
    ([, start = '', end = '', x, y, width, height]) => ({
      startSec: vttTime(start),
      endSec: vttTime(end),
      x: Number(x),
      y: Number(y),
      width: Number(width),
      height: Number(height),
    }),
  )
}
