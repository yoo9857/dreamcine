'use client'

import { useMemo } from 'react'

import type { SoundChunk } from '@/src/components/player/engine/stream'

export const PEAKS_PER_SEC = 50
/** 말소리의 크기만 보면 되므로 가장 낮은 음질로 푼다. */
const SAMPLE_RATE = 8000
const BUCKET = SAMPLE_RATE / PEAKS_PER_SEC

export interface SoundWave {
  /** 20ms 마다의 소리 크기(0~255). 아직 받지 않은 곳은 0. */
  readonly peaks: Uint8Array
  readonly receive: (chunk: SoundChunk) => void
  /** 새 소리가 들어오면 알린다. 돌려받은 함수로 그만 듣는다. */
  readonly listen: (onGrow: () => void) => () => void
}

export function writePeaks(
  peaks: Uint8Array,
  samples: Float32Array,
  startSec: number,
): void {
  const first = Math.round(startSec * PEAKS_PER_SEC)
  for (let bucket = 0; bucket * BUCKET < samples.length; bucket += 1) {
    let loudest = 0
    for (
      let index = bucket * BUCKET;
      index < Math.min((bucket + 1) * BUCKET, samples.length);
      index += 1
    )
      loudest = Math.max(loudest, Math.abs(samples[index] ?? 0))
    if (first + bucket < peaks.length)
      peaks[first + bucket] = Math.min(255, Math.round(loudest * 255))
  }
}

/**
 * 재생하려고 받은 소리로 파형을 만든다. 따로 내려받지 않으므로 서버에 짐이
 * 늘지 않는 대신, 아직 지나가지 않은 곳은 비어 있다가 다가가면 채워진다.
 * 소리를 풀 수 없는 브라우저에서는 파형 없이 시간표만 보인다.
 */
export function useSoundWave(durationSec: number): SoundWave {
  return useMemo(() => {
    const peaks = new Uint8Array(Math.ceil(durationSec * PEAKS_PER_SEC) + 1)
    const listeners = new Set<() => void>()
    return {
      peaks,
      listen: (onGrow) => {
        listeners.add(onGrow)
        return () => {
          listeners.delete(onGrow)
        }
      },
      receive: ({ bytes, startSec }) => {
        if (typeof OfflineAudioContext === 'undefined') return
        void new OfflineAudioContext(1, 1, SAMPLE_RATE)
          .decodeAudioData(bytes.buffer)
          .then((sound) => {
            writePeaks(peaks, sound.getChannelData(0), startSec)
            for (const onGrow of listeners) onGrow()
          })
          .catch(() => undefined)
      },
    }
  }, [durationSec])
}
