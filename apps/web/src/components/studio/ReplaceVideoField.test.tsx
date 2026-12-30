// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { UploadApi, UploadState } from '@/src/hooks/use-upload'

const IDLE: UploadState = {
  phase: 'idle',
  uploadId: null,
  assetId: null,
  bytesSent: 0,
  bytesTotal: 0,
  progress: 0,
  etaSec: null,
  transcodeProgress: 0,
  errorCode: null,
}
const router = vi.hoisted(() => ({ refresh: vi.fn() }))
const engine = vi.hoisted(() => ({
  state: null as unknown as UploadState,
  start: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  abort: vi.fn(),
  retry: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/src/hooks/use-upload', async () => ({
  ...(await vi.importActual<typeof import('@/src/hooks/use-upload')>(
    '@/src/hooks/use-upload',
  )),
  useUpload: (): UploadApi => ({ ...engine }),
}))

const { ReplaceVideoField } = await import('./ReplaceVideoField')

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ReplaceVideoField', () => {
  const field = (busy = vi.fn()): React.ReactElement => (
    <ReplaceVideoField
      episodeId="episode_1"
      assetId="asset_old"
      availableAssets={[]}
      onBusy={busy}
    />
  )
  const pick = (): void => {
    fireEvent.change(screen.getByLabelText('바꿀 영상 파일'), {
      target: { files: [new File(['v'], 'new.mp4', { type: 'video/mp4' })] },
    })
  }
  const state = (patch: Partial<UploadState>): void => {
    engine.state = { ...IDLE, ...patch }
  }

  beforeEach(() => {
    engine.state = IDLE
    engine.start.mockReset().mockResolvedValue(undefined)
  })

  it('keeps the playing video until the new one is converted, then swaps it once', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    const busy = vi.fn()
    const view = render(field(busy))
    pick()
    await waitFor(() => {
      expect(engine.start).toHaveBeenCalledOnce()
    })
    state({ phase: 'transcoding', assetId: 'asset_new', transcodeProgress: 40 })
    view.rerender(field(busy))
    expect(screen.getByRole('status').textContent).toContain('변환하는 중 40%')
    expect(busy).toHaveBeenLastCalledWith(true)
    expect(fetchMock).not.toHaveBeenCalled()

    state({ phase: 'ready', assetId: 'asset_new' })
    view.rerender(field(busy))
    expect(await screen.findByText('새 영상으로 바꿨어요.')).toBeDefined()
    view.rerender(field(busy))
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/episodes/episode_1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ assetId: 'asset_new' }),
      }),
    )
    expect(busy).toHaveBeenLastCalledWith(false)
  })

  it('ignores a video that another screen is still uploading', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    state({ phase: 'ready', assetId: 'asset_elsewhere' })
    render(field())
    expect(fetchMock).not.toHaveBeenCalled()
    expect(
      screen.getByRole('button', { name: '새 파일로 바꾸기' }),
    ).toBeDefined()
  })

  it('offers another try when the swap itself fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    const view = render(field())
    pick()
    await waitFor(() => {
      expect(engine.start).toHaveBeenCalledOnce()
    })
    state({ phase: 'ready', assetId: 'asset_new' })
    view.rerender(field())
    fireEvent.click(await screen.findByRole('button', { name: '다시 하기' }))
    expect(await screen.findByText('새 영상으로 바꿨어요.')).toBeDefined()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
