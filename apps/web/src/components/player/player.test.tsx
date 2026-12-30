// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AgeGate } from '../AgeGate'
import { HlsPlayer } from './HlsPlayer'
import { PlayerControls } from './PlayerControls'
import type { PlayerState } from '@/src/hooks/use-player'

const hlsMocks = vi.hoisted(() => ({ instances: [] as MockHls[] }))

class MockHls {
  static readonly Events = {
    MANIFEST_PARSED: 'manifest',
    BUFFER_APPENDING: 'appending',
    ERROR: 'error',
  }
  static readonly ErrorTypes = {
    NETWORK_ERROR: 'networkError',
    MEDIA_ERROR: 'mediaError',
  }
  static supported = true
  static isSupported(): boolean {
    return MockHls.supported
  }
  readonly handlers = new Map<string, (...args: never[]) => void>()
  readonly startLoad = vi.fn()
  readonly recoverMediaError = vi.fn()
  readonly destroy = vi.fn()
  readonly attachMedia = vi.fn()
  readonly loadSource = vi.fn()
  readonly levels = [{ height: 720, bitrate: 2_800_000 }]
  currentLevel = -1
  constructor() {
    hlsMocks.instances.push(this)
  }
  on(name: string, handler: (...args: never[]) => void): void {
    this.handlers.set(name, handler)
  }
}

vi.mock('hls.js', () => ({ default: MockHls }))

const STATE: PlayerState = {
  status: 'paused',
  positionSec: 30,
  bufferedSec: 60,
  volume: 0.8,
  muted: false,
  playbackRate: 1,
  levels: [{ index: 0, height: 720, bitrate: 2_800_000 }],
  currentLevel: -1,
  isFullscreen: false,
  errorCode: null,
}

beforeEach(() => {
  hlsMocks.instances.length = 0
  MockHls.supported = true
  vi.restoreAllMocks()
})

afterEach(() => {
  cleanup()
})

describe('PlayerControls', () => {
  it('exposes accessible playback, seek, sound, quality, and fullscreen controls', () => {
    const toggle = vi.fn()
    const seekBy = vi.fn()
    const level = vi.fn()
    render(
      <PlayerControls
        state={STATE}
        durationSec={120}
        onTogglePlayback={toggle}
        onSeek={vi.fn()}
        onSeekBy={seekBy}
        onVolumeChange={vi.fn()}
        onToggleMuted={vi.fn()}
        onPlaybackRateChange={vi.fn()}
        onToggleFullscreen={vi.fn()}
        onLevelChange={level}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '재생' }))
    fireEvent.click(screen.getByRole('button', { name: '10초 앞으로' }))
    fireEvent.change(screen.getByRole('combobox', { name: '화질' }), {
      target: { value: '0' },
    })
    expect(toggle).toHaveBeenCalledOnce()
    expect(seekBy).toHaveBeenCalledWith(10)
    expect(level).toHaveBeenCalledWith(0)
    expect(screen.getByRole('slider', { name: '재생 위치' })).toBeDefined()
    expect(screen.getByRole('button', { name: '전체 화면' })).toBeDefined()
  })
})

describe('HlsPlayer', () => {
  it('replaces the initial loader with play controls when media is ready', async () => {
    render(
      <HlsPlayer
        masterUrl="https://cdn.example.com/master.m3u8"
        startAtSec={0}
        durationSec={120}
        onProgress={vi.fn()}
        onWatchedSeconds={vi.fn()}
        onEnded={vi.fn()}
        onError={vi.fn()}
      />,
    )
    const video = await screen.findByLabelText('에피소드 동영상')

    fireEvent.loadStart(video)
    expect(screen.getByLabelText('영상을 불러오는 중')).toBeDefined()

    fireEvent.canPlay(video)
    await waitFor(() => {
      expect(screen.queryByLabelText('영상을 불러오는 중')).toBeNull()
    })
    expect(screen.getAllByRole('button', { name: '재생' })).toHaveLength(2)
  })

  it('처음 온 사람에게도 소리가 들린다', async () => {
    localStorage.clear()
    render(
      <HlsPlayer
        masterUrl="https://cdn.example.com/master.m3u8"
        startAtSec={0}
        durationSec={120}
        onProgress={vi.fn()}
        onWatchedSeconds={vi.fn()}
        onEnded={vi.fn()}
        onError={vi.fn()}
      />,
    )
    const video =
      await screen.findByLabelText<HTMLVideoElement>('에피소드 동영상')
    expect(video.volume).toBe(1)
  })

  it('편집기에서는 그림만 보이고, 받은 소리를 머리말과 붙여 나눠 준다', async () => {
    const onSound = vi.fn()
    render(
      <HlsPlayer
        bare
        masterUrl="https://cdn.example.com/master.m3u8"
        startAtSec={0}
        durationSec={120}
        onSound={onSound}
        onProgress={vi.fn()}
        onWatchedSeconds={vi.fn()}
        onEnded={vi.fn()}
        onError={vi.fn()}
      />,
    )
    await screen.findByLabelText('에피소드 동영상')
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    await waitFor(() => {
      expect(hlsMocks.instances).toHaveLength(1)
    })
    const send = hlsMocks.instances[0]?.handlers.get('appending') as (
      name: string,
      data: object,
    ) => void
    const frag = { start: 6, elementaryStreams: { audio: { startPTS: 6.02 } } }
    const head = Uint8Array.from([0, 0, 0, 8, 0x66, 0x74, 0x79, 0x70])
    send('', { type: 'audio', data: Uint8Array.of(1, 2), frag })
    send('', { type: 'audio', data: head, frag })
    send('', { type: 'video', data: Uint8Array.of(9), frag })
    send('', { type: 'audio', data: Uint8Array.of(1, 2), frag })
    expect(onSound).toHaveBeenCalledTimes(1)
    expect(onSound).toHaveBeenCalledWith({
      bytes: Uint8Array.from([...head, 1, 2]),
      startSec: 6.02,
    })
  })

  it('does not report buffering while media is intentionally paused', async () => {
    render(
      <HlsPlayer
        masterUrl="https://cdn.example.com/master.m3u8"
        startAtSec={0}
        durationSec={120}
        onProgress={vi.fn()}
        onWatchedSeconds={vi.fn()}
        onEnded={vi.fn()}
        onError={vi.fn()}
      />,
    )
    const video = await screen.findByLabelText('에피소드 동영상')

    fireEvent.loadStart(video)
    fireEvent.waiting(video)

    await waitFor(() => {
      expect(screen.queryByLabelText('영상을 불러오는 중')).toBeNull()
    })
  })

  const playing = async (): Promise<{
    readonly video: HTMLVideoElement
    readonly shell: HTMLElement
  }> => {
    render(
      <HlsPlayer
        masterUrl="https://cdn.example.com/master.m3u8"
        startAtSec={0}
        durationSec={60}
        onProgress={vi.fn()}
        onWatchedSeconds={vi.fn()}
        onEnded={vi.fn()}
        onError={vi.fn()}
      />,
    )
    const video =
      await screen.findByLabelText<HTMLVideoElement>('에피소드 동영상')
    const shell = video.parentElement
    if (shell === null) throw new Error()
    act(() => {
      fireEvent(video, new Event('playing'))
    })
    return { video, shell }
  }

  it('재생 중의 첫 손길은 컨트롤만 부르고 아무것도 누르지 않는다', async () => {
    const { video, shell } = await playing()
    const paused = vi.spyOn(video, 'paused', 'get').mockReturnValue(false)
    const pause = vi.spyOn(video, 'pause').mockReturnValue()
    const visible = (): boolean =>
      shell.className.includes('is-controls-visible')
    const tap = (target: Element): void => {
      fireEvent.pointerDown(target, { pointerType: 'touch' })
      fireEvent.pointerLeave(shell, { pointerType: 'touch' })
      fireEvent.click(target)
    }
    const center = screen.getAllByRole('button', { name: '일시정지' })[0]
    if (center === undefined) throw new Error()
    fireEvent.pointerLeave(shell, { pointerType: 'mouse' })
    expect(visible()).toBe(false)
    tap(center)
    expect(visible()).toBe(true)
    expect(pause).not.toHaveBeenCalled()
    tap(center)
    expect(pause).toHaveBeenCalledOnce()
    tap(video)
    expect(visible()).toBe(false)
    paused.mockRestore()
  })

  it('브라우저 단축키와 재생기 밖의 버튼을 가로채지 않는다', async () => {
    const { video } = await playing()
    const outside = document.createElement('button')
    document.body.append(outside)
    // fireEvent 는 누군가 기본 동작을 막았으면 false 를 준다.
    expect(fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true })).toBe(
      true,
    )
    expect(fireEvent.keyDown(outside, { key: ' ' })).toBe(true)
    const play = vi.spyOn(video, 'play').mockResolvedValue()
    expect(fireEvent.keyDown(document.body, { key: ' ' })).toBe(false)
    expect(play).toHaveBeenCalled()
    outside.remove()
  })

  it('uses native HLS on Safari without creating hls.js', async () => {
    MockHls.supported = false
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe')
    render(
      <HlsPlayer
        masterUrl="https://cdn.example.com/master.m3u8"
        startAtSec={0}
        durationSec={120}
        onProgress={vi.fn()}
        onWatchedSeconds={vi.fn()}
        onEnded={vi.fn()}
        onError={vi.fn()}
      />,
    )
    await waitFor(() => {
      expect(screen.getByLabelText('에피소드 동영상').getAttribute('src')).toBe(
        'https://cdn.example.com/master.m3u8',
      )
    })
    expect(hlsMocks.instances).toHaveLength(0)
  })

  it('prefers hls.js when native HLS and manual renditions are available', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe')
    render(
      <HlsPlayer
        masterUrl="https://cdn.example.com/master.m3u8"
        startAtSec={0}
        durationSec={120}
        onProgress={vi.fn()}
        onWatchedSeconds={vi.fn()}
        onEnded={vi.fn()}
        onError={vi.fn()}
      />,
    )
    await waitFor(() => {
      expect(hlsMocks.instances).toHaveLength(1)
    })
    expect(hlsMocks.instances[0]?.loadSource).toHaveBeenCalledWith(
      'https://cdn.example.com/master.m3u8',
    )
  })

  it('limits fatal network recovery to three retries', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('')
    const onError = vi.fn()
    render(
      <HlsPlayer
        masterUrl="https://cdn.example.com/master.m3u8"
        startAtSec={0}
        durationSec={120}
        onProgress={vi.fn()}
        onWatchedSeconds={vi.fn()}
        onEnded={vi.fn()}
        onError={onError}
      />,
    )
    await waitFor(() => {
      expect(hlsMocks.instances).toHaveLength(1)
    })
    const instance = hlsMocks.instances[0]
    const handler = instance?.handlers.get('error')
    expect(handler).toBeDefined()
    act(() => {
      for (let index = 0; index < 4; index += 1)
        handler?.(null as never, { fatal: true, type: 'networkError' } as never)
    })
    expect(instance?.startLoad).toHaveBeenCalledTimes(3)
    expect(instance?.destroy).toHaveBeenCalledOnce()
    expect(onError).toHaveBeenCalledWith('E_PLAYER_NETWORK')
  })
})

describe('AgeGate', () => {
  it('uses the stored birth date for A19 and shows a safe failure message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 403 }),
    )
    render(<AgeGate episodeId="episode_1" rating="A19" authenticated />)
    expect(screen.queryByRole('spinbutton')).toBeNull()
    expect(screen.getByText(/가입 시 등록한 생년월일/u)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: '확인하고 재생' }))
    expect(await screen.findByRole('alert')).toBeDefined()
    expect(fetch).toHaveBeenCalledWith(
      '/api/episodes/episode_1/age-confirm',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      }),
    )
  })
})
