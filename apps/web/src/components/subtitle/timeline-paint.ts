import { PEAKS_PER_SEC } from './use-sound-wave'
import { rulerLabel, rulerStepSec } from './timeline-scale'

export interface TimelineView {
  /** 화면 가운데에 있는 시각. */
  readonly centerMs: number
  readonly pxPerSec: number
  readonly width: number
  readonly height: number
}

/** 위의 눈금과 아래의 글자 자리. CSS 의 같은 이름과 맞춘다. */
const RULER_PX = 24
const LANE_PX = 38
const BAR_PX = 3
const WAVE = 'rgb(198 207 213 / 46%)'
const TICK = 'rgb(255 255 255 / 20%)'
const LABEL = '#8d9aa3'

export function xOf(view: TimelineView, ms: number): number {
  return ((ms - view.centerMs) * view.pxPerSec) / 1000 + view.width / 2
}

export function msAt(view: TimelineView, x: number): number {
  return view.centerMs + ((x - view.width / 2) * 1000) / view.pxPerSec
}

/** 끝에서 이만큼은 비워 둔다. 손잡이가 화면 밖으로 나가지 않는다. */
const EDGE_PX = 28

/**
 * 지금을 가운데 두되, 영상의 앞뒤 빈 곳은 보이지 않게 한다. 처음 열었을 때
 * 시간표의 절반이 비어 있지 않다.
 */
export function restCenterMs(
  view: TimelineView,
  nowMs: number,
  durationMs: number,
): number {
  const halfMs = ((view.width / 2 - EDGE_PX) * 1000) / view.pxPerSec
  return durationMs <= halfMs * 2
    ? durationMs / 2
    : Math.max(halfMs, Math.min(nowMs, durationMs - halfMs))
}

function paintRuler(
  context: CanvasRenderingContext2D,
  view: TimelineView,
  durationMs: number,
): void {
  const stepSec = rulerStepSec(view.pxPerSec)
  const last = Math.min(durationMs, msAt(view, view.width)) / 1000
  const first = Math.max(0, Math.floor(msAt(view, 0) / 1000 / stepSec))
  for (let index = first; index * stepSec <= last; index += 1) {
    const x = Math.round(xOf(view, index * stepSec * 1000))
    context.fillStyle = TICK
    context.fillRect(x, 7, 1, 10)
    context.fillStyle = LABEL
    context.fillText(rulerLabel(index * stepSec, stepSec), x + 6, 12)
  }
}

function paintWave(
  context: CanvasRenderingContext2D,
  view: TimelineView,
  durationMs: number,
  peaks: Uint8Array,
  loudest: number,
): void {
  const middle = (RULER_PX + view.height - LANE_PX) / 2
  const room = (view.height - LANE_PX - RULER_PX) / 2 - 3
  const barMs = (BAR_PX * 1000) / view.pxPerSec
  // 막대를 시각에 붙여 둔다. 화면에 붙이면 넘길 때 파형이 끓는다.
  const first = Math.max(0, Math.floor(msAt(view, 0) / barMs))
  const last = Math.min(durationMs, msAt(view, view.width)) / barMs
  context.fillStyle = WAVE
  for (let bar = first; bar < last; bar += 1) {
    const from = Math.floor((bar * barMs * PEAKS_PER_SEC) / 1000)
    const to = Math.max(
      from + 1,
      Math.floor(((bar + 1) * barMs * PEAKS_PER_SEC) / 1000),
    )
    let peak = 0
    for (let index = from; index < to; index += 1)
      peak = Math.max(peak, peaks[index] ?? 0)
    if (peak === 0) continue
    const half = Math.max(1, (peak / loudest) ** 0.7 * room)
    context.fillRect(xOf(view, bar * barMs), middle - half, 2, half * 2)
  }
}

/**
 * 캔버스를 보이는 크기에 맞춘다. 글꼴도 여기서 한 번만 정한다 — 정할 때마다
 * 브라우저가 페이지 전체의 모양을 다시 계산해, 장면마다 하면 끊긴다.
 */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): void {
  canvas.width = Math.round(width * window.devicePixelRatio)
  canvas.height = Math.round(height * window.devicePixelRatio)
  const context = canvas.getContext('2d')
  if (context === null) return
  context.font = `500 11px ${getComputedStyle(canvas).fontFamily}`
  context.textBaseline = 'middle'
}

export function paintTimeline(
  canvas: HTMLCanvasElement,
  view: TimelineView,
  durationMs: number,
  peaks: Uint8Array,
  loudest: number,
): void {
  const context = canvas.getContext('2d')
  if (context === null) return
  const ratio = canvas.width / Math.max(1, view.width)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, view.width, view.height)
  paintRuler(context, view, durationMs)
  if (loudest > 0) paintWave(context, view, durationMs, peaks, loudest)
}
