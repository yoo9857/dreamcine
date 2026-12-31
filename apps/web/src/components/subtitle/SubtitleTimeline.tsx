'use client'

import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

import {
  clockTenths,
  edgeRange,
  moveCue,
  moveEdge,
  type CueEdge,
  type CueTime,
  type DraftCue,
} from './subtitle-draft'
import { SubtitleTransport } from './SubtitleTransport'
import {
  fitCanvas,
  msAt,
  paintTimeline,
  restCenterMs,
  xOf,
  type TimelineView,
} from './timeline-paint'
import { clampScale, SCALE_DEFAULT } from './timeline-scale'
import type { SoundWave } from './use-sound-wave'

type Gesture =
  | {
      readonly kind: 'scrub'
      readonly fromX: number
      readonly fromMs: number
      readonly fromNowMs: number
      readonly target: string | null
      moved: boolean
      lastX: number
      lastAt: number
    }
  | { readonly kind: 'pinch'; readonly gap: number; readonly from: number }
  | {
      readonly kind: 'time'
      readonly id: string
      /** 없으면 문장을 통째로 옮긴다. */
      readonly edge: CueEdge | null
      readonly gripMs: number
      readonly stroke: number
    }

/** 이만큼은 움직여야 끌기다. 그 전에는 누른 것이다. */
const DRAG_PX = 4
const EASE = 0.24
const FLING_DECAY = 0.94
const KEY_STEP_MS = 100
/** 끝나는 순간에 서면 그 문장이 화면에서 사라진다. */
const TAIL_MS = 60
const EDGES = [
  { edge: 'startMs', label: '시작 시각' },
  { edge: 'endMs', label: '끝 시각' },
] as const

/**
 * 소리 파형 위에 문장이 놓인 시간표. 붉은 선이 지금이다. 바닥을 끌면 선은 그
 * 자리에 있고 시간이 그 밑으로 지나간다. 고른 문장의 양 끝을 끌면 시각이 바뀐다.
 */
export const SubtitleTimeline = memo(function SubtitleTimeline({
  video,
  cues,
  openId,
  playingId,
  durationMs,
  wave,
  onSelect,
  onScrub,
  onRetime,
}: {
  readonly video: HTMLVideoElement | null
  readonly cues: readonly DraftCue[]
  readonly openId: string | null
  readonly playingId: string | null
  readonly durationMs: number
  readonly wave: SoundWave
  readonly onSelect: (id: string) => void
  readonly onScrub: (ms: number) => void
  readonly onRetime: (
    id: string,
    patch: Partial<CueTime>,
    stroke: number,
  ) => void
}): ReactNode {
  const [pxPerSec, setPxPerSec] = useState(SCALE_DEFAULT)
  const [tile, setTile] = useState(0)
  const [width, setWidth] = useState(0)
  const [dragging, setDragging] = useState<CueEdge | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const lane = useRef<HTMLDivElement>(null)
  const now = useRef<HTMLDivElement>(null)
  const clock = useRef<HTMLElement>(null)
  const view = useRef<TimelineView>({
    centerMs: 0,
    pxPerSec,
    width: 0,
    height: 0,
  })
  const gesture = useRef<Gesture | null>(null)
  const pointers = useRef(new Map<number, number>())
  const fling = useRef(0)
  const frame = useRef<number | null>(null)
  /** 옮겨 달라고 했지만 영상이 아직 가지 못한 시각. */
  const wantedMs = useRef<number | null>(null)
  const loudest = useRef(0)
  const strokes = useRef(0)
  const latest = useRef({ cues, durationMs, onRetime, onScrub, onSelect })
  latest.current = { cues, durationMs, onRetime, onScrub, onSelect }

  const nowMs = useCallback(
    (): number => wantedMs.current ?? (video?.currentTime ?? 0) * 1000,
    [video],
  )
  const seek = useCallback(
    (ms: number): void => {
      if (video === null) return
      const toMs = Math.max(0, Math.min(ms, latest.current.durationMs))
      if (!video.paused) video.pause()
      // 앞선 이동이 끝나기 전에 또 보내면 화면이 한 번도 그려지지 않는다.
      if (video.readyState > 0) wantedMs.current = toMs
      if (!video.seeking) video.currentTime = toMs / 1000
      latest.current.onScrub(toMs)
    },
    [video],
  )

  const paint = useCallback((): void => {
    const current = view.current
    if (canvas.current === null || current.width === 0) return
    const shiftPx =
      current.width / 2 - (current.centerMs * current.pxPerSec) / 1000
    if (lane.current !== null)
      lane.current.style.transform = `translate3d(${String(shiftPx)}px,0,0)`
    if (now.current !== null)
      now.current.style.transform = `translate3d(${String(xOf(current, nowMs()))}px,0,0)`
    const time = clockTenths(nowMs())
    if (clock.current !== null && clock.current.textContent !== time)
      clock.current.textContent = time
    paintTimeline(
      canvas.current,
      current,
      latest.current.durationMs,
      wave.peaks,
      loudest.current,
    )
    setTile(
      Math.floor((current.centerMs * current.pxPerSec) / 1000 / current.width),
    )
  }, [nowMs, wave])

  /** 움직이는 것이 있는 동안만 돈다. 멈춘 화면은 배터리를 쓰지 않는다. */
  const wake = useCallback((): void => {
    if (frame.current !== null) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const tick = (): void => {
      const current = view.current
      const held = gesture.current
      let restless = held !== null
      if (Math.abs(fling.current) > 0.4) {
        const fromMs = nowMs()
        const toMs = Math.max(
          0,
          Math.min(
            fromMs + (fling.current * 1000) / current.pxPerSec,
            latest.current.durationMs,
          ),
        )
        fling.current = toMs === fromMs ? 0 : fling.current * FLING_DECAY
        view.current = {
          ...current,
          centerMs: current.centerMs + toMs - fromMs,
        }
        seek(toMs)
        restless = true
      } else if (held === null || held.kind === 'pinch') {
        const distance =
          restCenterMs(current, nowMs(), latest.current.durationMs) -
          current.centerMs
        const playing = video !== null && !video.paused
        const step =
          calm || Math.abs(distance) < (playing ? 90 : 1)
            ? distance
            : distance * EASE
        view.current = { ...current, centerMs: current.centerMs + step }
        restless ||= playing || step !== distance
      }
      paint()
      frame.current = restless ? requestAnimationFrame(tick) : null
    }
    frame.current = requestAnimationFrame(tick)
  }, [nowMs, paint, seek, video])

  useEffect(() => {
    wake()
    if (video === null) return
    const arrive = (): void => {
      const wanted = wantedMs.current
      if (wanted !== null && !video.seeking) {
        // 끄는 동안 지나친 시각은 건너뛰고 마지막 자리로만 간다.
        const missed = Math.abs(wanted - video.currentTime * 1000)
        if (missed > 1) video.currentTime = wanted / 1000
        if (gesture.current === null) wantedMs.current = null
      }
      wake()
    }
    const events = ['playing', 'pause', 'seeking', 'timeupdate'] as const
    for (const name of events) video.addEventListener(name, wake)
    video.addEventListener('seeked', arrive)
    video.addEventListener('loadedmetadata', arrive)
    return () => {
      for (const name of events) video.removeEventListener(name, wake)
      video.removeEventListener('seeked', arrive)
      video.removeEventListener('loadedmetadata', arrive)
    }
  }, [video, wake])
  // 영상이 아직 오지 않았어도 고른 문장으로 먼저 간다. 오면 그 장면부터 연다.
  useEffect(() => {
    const cue = latest.current.cues.find((candidate) => candidate.id === openId)
    if (video === null || cue === undefined || video.readyState > 0) return
    wantedMs.current = cue.startMs
    wake()
  }, [openId, video, wake])
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
    },
    [wake],
  )
  useEffect(
    () =>
      wave.listen(() => {
        loudest.current = wave.peaks.reduce(
          (most, peak) => Math.max(most, peak),
          0,
        )
        wake()
      }),
    [wake, wave],
  )

  useLayoutEffect(() => {
    view.current = { ...view.current, pxPerSec }
    paint()
  }, [paint, pxPerSec, width])
  useEffect(() => {
    const target = track.current
    if (target === null || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      const box = target.getBoundingClientRect()
      const first = view.current.width === 0
      view.current = { ...view.current, width: box.width, height: box.height }
      // 처음부터 제자리에서 시작한다. 열자마자 미끄러지지 않는다.
      if (first)
        view.current = {
          ...view.current,
          centerMs: restCenterMs(
            view.current,
            nowMs(),
            latest.current.durationMs,
          ),
        }
      if (canvas.current !== null)
        fitCanvas(canvas.current, box.width, box.height)
      setWidth(box.width)
      paint()
    })
    observer.observe(target)
    // 바퀴로 넘길 때 페이지나 브라우저 확대가 함께 움직이지 않게 한다.
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault()
      if (event.ctrlKey || event.metaKey) {
        setPxPerSec((scale) =>
          clampScale(scale * Math.exp(-event.deltaY / 240)),
        )
        return
      }
      const deltaPx =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY
      seek(nowMs() + (deltaPx * 1000) / view.current.pxPerSec)
      wake()
    }
    // 맥의 사파리는 트랙패드로 벌리는 손짓을 바퀴가 아니라 이 사건으로 보낸다.
    // 화면을 두 손가락으로 벌릴 때도 오지만 그때는 포인터가 이미 다룬다.
    let pinchedFrom = 0
    const onGesture = (event: Event): void => {
      event.preventDefault()
      if (event.type === 'gesturestart') pinchedFrom = view.current.pxPerSec
      else if (
        pointers.current.size === 0 &&
        'scale' in event &&
        typeof event.scale === 'number'
      )
        setPxPerSec(clampScale(pinchedFrom * event.scale))
    }
    target.addEventListener('wheel', onWheel, { passive: false })
    target.addEventListener('gesturestart', onGesture)
    target.addEventListener('gesturechange', onGesture)
    return () => {
      observer.disconnect()
      target.removeEventListener('wheel', onWheel)
      target.removeEventListener('gesturestart', onGesture)
      target.removeEventListener('gesturechange', onGesture)
    }
  }, [nowMs, paint, seek, wake])

  const retime = (
    id: string,
    edge: CueEdge | null,
    toMs: number,
    stroke: number,
  ): void => {
    const { cues: all, durationMs: end } = latest.current
    const patch =
      edge === null
        ? moveCue(all, id, toMs, end)
        : moveEdge(all, id, edge, toMs, end)
    latest.current.onRetime(id, patch, stroke)
    seek(
      edge === 'endMs' ? (patch.endMs ?? toMs) - TAIL_MS : (patch.startMs ?? 0),
    )
  }
  const localX = (event: PointerEvent): number =>
    event.clientX - (track.current?.getBoundingClientRect().left ?? 0)
  const pinchGap = (): number => {
    const [first = 0, second = 0] = [...pointers.current.values()]
    return Math.max(20, Math.abs(first - second))
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0 || !(event.target instanceof HTMLElement)) return
    const x = localX(event)
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, x)
    fling.current = 0
    if (pointers.current.size === 2) {
      gesture.current = { kind: 'pinch', gap: pinchGap(), from: pxPerSec }
      wake()
      return
    }
    const grip = event.target.closest<HTMLElement>('[data-edge]')
    const id =
      event.target.closest<HTMLElement>('[data-block]')?.dataset.block ?? null
    const cue = cues.find((candidate) => candidate.id === id)
    const edge = EDGES.find((side) => side.edge === grip?.dataset.edge)?.edge
    // 고른 문장은 화면 한가운데에 있다. 손가락으로는 넘기려다 옮기기 쉬워
    // 양 끝만 움직인다.
    if (
      cue !== undefined &&
      (edge !== undefined ||
        (cue.id === openId && event.pointerType !== 'touch'))
    ) {
      strokes.current += 1
      gesture.current = {
        kind: 'time',
        id: cue.id,
        edge: edge ?? null,
        gripMs: msAt(view.current, x) - cue[edge ?? 'startMs'],
        stroke: strokes.current,
      }
      setDragging(edge ?? null)
      grip?.focus({ preventScroll: true })
      event.preventDefault()
    } else
      gesture.current = {
        kind: 'scrub',
        fromX: x,
        fromMs: view.current.centerMs,
        fromNowMs: nowMs(),
        target: id,
        moved: false,
        lastX: x,
        lastAt: event.timeStamp,
      }
    wake()
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!pointers.current.has(event.pointerId)) return
    const x = localX(event)
    pointers.current.set(event.pointerId, x)
    const held = gesture.current
    if (held?.kind === 'pinch') {
      if (pointers.current.size === 2)
        setPxPerSec(clampScale((held.from * pinchGap()) / held.gap))
    } else if (held?.kind === 'time')
      retime(
        held.id,
        held.edge,
        msAt(view.current, x) - held.gripMs,
        held.stroke,
      )
    else if (held?.kind === 'scrub') {
      if (!held.moved && Math.abs(x - held.fromX) < DRAG_PX) return
      held.moved = true
      const elapsed = Math.max(1, event.timeStamp - held.lastAt)
      fling.current = 0
      const speed = ((held.lastX - x) / elapsed) * 16
      held.lastX = x
      held.lastAt = event.timeStamp
      pointerSpeed.current = pointerSpeed.current * 0.4 + speed * 0.6
      const dragMs = ((held.fromX - x) * 1000) / view.current.pxPerSec
      const toMs = Math.max(0, Math.min(held.fromNowMs + dragMs, durationMs))
      view.current = {
        ...view.current,
        centerMs: held.fromMs + toMs - held.fromNowMs,
      }
      seek(toMs)
    }
  }
  const pointerSpeed = useRef(0)
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>): void => {
    if (!pointers.current.delete(event.pointerId)) return
    const held = gesture.current
    gesture.current = null
    setDragging(null)
    if (held?.kind === 'scrub' && event.type === 'pointerup') {
      if (!held.moved) {
        if (held.target !== null) onSelect(held.target)
        else seek(msAt(view.current, held.fromX))
      } else if (event.timeStamp - held.lastAt < 60)
        fling.current = pointerSpeed.current
    }
    pointerSpeed.current = 0
    if (video !== null && !video.seeking) wantedMs.current = null
    wake()
  }

  const onGripKey = (event: KeyboardEvent, cue: DraftCue, edge: CueEdge) => {
    const direction =
      event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (direction === 0) return
    event.preventDefault()
    if (!event.repeat) strokes.current += 1
    retime(cue.id, edge, cue[edge] + direction * KEY_STEP_MS, strokes.current)
  }

  const shown = useMemo(() => {
    const spanMs = (width * 1000) / pxPerSec
    return cues.filter(
      (cue) =>
        cue.id === openId ||
        (cue.endMs > (tile - 1) * spanMs && cue.startMs < (tile + 2) * spanMs),
    )
  }, [cues, openId, pxPerSec, tile, width])

  return (
    <section className="studio-subtitle-timeline" aria-label="시간표">
      <SubtitleTransport
        video={video}
        clock={clock}
        durationMs={durationMs}
        pxPerSec={pxPerSec}
        onScale={setPxPerSec}
      />
      <div
        ref={track}
        className="studio-subtitle-track"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <canvas ref={canvas} aria-hidden="true" />
        <div ref={lane} className="studio-subtitle-lane">
          {shown.map((cue) => (
            <div
              key={cue.id}
              data-block={cue.id}
              data-open={cue.id === openId}
              data-playing={cue.id === playingId}
              data-check={cue.check !== undefined}
              style={{
                left: (cue.startMs * pxPerSec) / 1000,
                width: ((cue.endMs - cue.startMs) * pxPerSec) / 1000,
              }}
            >
              <span aria-hidden="true" dir="auto">
                {cue.text.replace(/\n/gu, ' ')}
              </span>
              {cue.id === openId
                ? EDGES.map(({ edge, label }) => {
                    const [min, max] = edgeRange(cues, cue.id, edge, durationMs)
                    return (
                      <div
                        key={edge}
                        role="slider"
                        tabIndex={0}
                        data-edge={edge}
                        data-dragging={dragging === edge}
                        aria-label={label}
                        aria-valuemin={min}
                        aria-valuemax={max}
                        aria-valuenow={cue[edge]}
                        aria-valuetext={clockTenths(cue[edge])}
                        onKeyDown={(event) => {
                          onGripKey(event, cue, edge)
                        }}
                      >
                        <b aria-hidden="true">{clockTenths(cue[edge])}</b>
                      </div>
                    )
                  })
                : null}
            </div>
          ))}
        </div>
        <div ref={now} className="studio-subtitle-now" aria-hidden="true" />
      </div>
    </section>
  )
})
