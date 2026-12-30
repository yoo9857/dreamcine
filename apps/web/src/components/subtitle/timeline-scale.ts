/** 1초가 화면에서 차지하는 너비. */
export const SCALE_MIN = 12
export const SCALE_MAX = 320
export const SCALE_DEFAULT = 84

/** 눈금 사이가 이보다 좁으면 숫자가 서로 붙는다. */
const LABEL_GAP_PX = 74
const STEPS_SEC = [0.5, 1, 2, 5, 10, 15, 30, 60, 300] as const

export function clampScale(pxPerSec: number): number {
  return Math.max(SCALE_MIN, Math.min(pxPerSec, SCALE_MAX))
}

export function rulerStepSec(pxPerSec: number): number {
  return STEPS_SEC.find((step) => step * pxPerSec >= LABEL_GAP_PX) ?? 600
}

export function rulerLabel(sec: number, stepSec: number): string {
  const whole = Math.floor(sec)
  const text = `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, '0')}`
  return stepSec < 1 ? `${text}.${String(Math.round((sec % 1) * 10))}` : text
}
