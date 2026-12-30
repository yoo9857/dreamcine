// @vitest-environment jsdom

import type { EpisodeResponse, SeriesResponse } from '@aidream/core'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AiDisclosureField } from './AiDisclosureField'
import { CreateEpisodeForm } from './CreateEpisodeForm'
import { CreateSeriesForm } from './CreateSeriesForm'
import { EditSeriesForm } from './EditSeriesForm'
import { EpisodeTable } from './EpisodeTable'
import { SeriesPerformancePanel } from './SeriesPerformancePanel'
import { StudioMediaLibrary } from './StudioMediaLibrary'
import { StudioSeriesTable } from './StudioSeriesTable'
import { StudioShell } from './StudioShell'

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }))
const navigation = vi.hoisted(() => ({ pathname: '/studio' }))

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => router,
}))

const EPISODE: EpisodeResponse = {
  id: 'episode_1',
  seriesId: 'series_1',
  seasonId: 'season_1',
  assetId: 'asset_1',
  number: 1,
  title: '첫 번째 꿈',
  description: null,
  status: 'DRAFT',
  ageRating: 'ALL',
  aiDisclosure: '생성형 AI로 배경을 제작했습니다.',
  publishAt: null,
  publishedAt: null,
  viewCount: '0',
  likeCount: 0,
  commentCount: 0,
  createdAt: '2026-08-25T00:00:00.000Z',
  updatedAt: '2026-08-25T00:00:00.000Z',
}

const SERIES: SeriesResponse = {
  id: 'series_1',
  ownerId: 'user_1',
  slug: 'first-dream',
  title: '첫 번째 꿈',
  synopsis: '한 사람의 취향이 작품이 되는 이야기',
  workType: 'SERIES',
  ageRating: 'ALL',
  isCompleted: false,
  commentsOff: false,
  episodeCount: 1,
  totalViews: '1200',
  createdAt: '2026-08-25T00:00:00.000Z',
  updatedAt: '2026-08-25T00:00:00.000Z',
}

beforeEach(() => {
  vi.restoreAllMocks()
  router.refresh.mockReset()
  router.push.mockReset()
  navigation.pathname = '/studio'
  window.history.replaceState(null, '', '/studio')
})

afterEach(() => {
  cleanup()
  window.sessionStorage.clear()
})

describe('StudioShell', () => {
  it('links content to its library and scrolls dashboard analytics', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }))

    render(
      <StudioShell displayName="Hanbin" handle="hanbin9857">
        <section id="analytics">Analytics</section>
        <section id="content">Content</section>
      </StudioShell>,
    )

    expect(
      screen.getByRole('link', { name: /콘텐츠/u }).getAttribute('href'),
    ).toBe('/studio/content')

    fireEvent.click(screen.getByRole('link', { name: /분석/u }))
    expect(window.location.hash).toBe('#analytics')
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'auto',
      block: 'start',
    })

    scrollIntoView.mockClear()
    fireEvent.click(screen.getByRole('link', { name: /분석/u }))
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })
})

describe('AiDisclosureField', () => {
  it('combines selected tools and custom details and preserves them when removing tools', () => {
    const onChange = vi.fn<(value: string) => void>()
    const { rerender } = render(
      <AiDisclosureField value="" onChange={onChange} />,
    )
    const refresh = (): void => {
      rerender(
        <AiDisclosureField
          value={onChange.mock.calls.at(-1)?.[0] ?? ''}
          onChange={onChange}
        />,
      )
    }
    fireEvent.click(screen.getByRole('button', { name: 'Runway' }))
    expect(onChange).toHaveBeenLastCalledWith('사용 도구: Runway')
    refresh()
    expect(
      screen.getByRole('textbox', { name: 'AI 제작 표기' }),
    ).toHaveProperty('required', false)
    fireEvent.click(screen.getByRole('button', { name: 'Kling' }))
    refresh()
    fireEvent.change(screen.getByRole('textbox', { name: 'AI 제작 표기' }), {
      target: { value: '직접 만든 도구로 배경 보정' },
    })
    expect(onChange).toHaveBeenLastCalledWith(
      '사용 도구: Runway, Kling\n제작 설명: 직접 만든 도구로 배경 보정',
    )
    refresh()
    fireEvent.click(screen.getByRole('button', { name: 'Runway' }))
    refresh()
    expect(
      screen.getByRole('textbox', { name: 'AI 제작 표기' }),
    ).toHaveProperty('value', '직접 만든 도구로 배경 보정')
    fireEvent.click(screen.getByRole('button', { name: 'Kling' }))
    expect(onChange).toHaveBeenLastCalledWith('직접 만든 도구로 배경 보정')
  })

  it('does not truncate an existing disclosure when adding tools exceeds 500 characters', () => {
    const onChange = vi.fn()
    render(<AiDisclosureField value={'가'.repeat(500)} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Runway' }))
    expect(screen.getByRole('alert').textContent).toContain('500자')
    expect(onChange).not.toHaveBeenCalled()
    expect(
      screen.getByRole('textbox', { name: 'AI 제작 표기' }),
    ).toHaveProperty('value', '가'.repeat(500))
  })

  it('is required and reports edits to its owner', () => {
    const onChange = vi.fn()
    render(<AiDisclosureField value="" onChange={onChange} />)
    const field = screen.getByRole('textbox', { name: 'AI 제작 표기' })
    expect(field.hasAttribute('required')).toBe(true)
    fireEvent.change(field, { target: { value: 'AI 배경 사용' } })
    expect(onChange).toHaveBeenCalledWith('AI 배경 사용')
  })
})

const READY_ASSET = {
  id: 'asset_ready',
  fileName: 'opening-scene.mp4',
  durationSec: 125,
  posterUrl: null,
  thumbnailUrl: 'https://cdn.example/thumb.jpg',
  spriteUrl: 'https://cdn.example/sprite.jpg',
  readyAt: '2026-08-25T00:00:00.000Z',
}

function renderReadyForm(): void {
  render(
    <CreateEpisodeForm
      seriesId="series_1"
      preferredAssetId={READY_ASSET.id}
      availableAssets={[READY_ASSET]}
    />,
  )
}

describe('CreateEpisodeForm', () => {
  it.each([
    [null, undefined],
    ['일본어', { sourceLanguage: 'ja' }],
  ])('sends the subtitle request for %s', async (language, expected) => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'))
    vi.stubGlobal('fetch', fetchMock)
    renderReadyForm()
    const title = screen.getByRole('textbox', { name: '회차 제목' })
    fireEvent.change(title, { target: { value: '밤' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'AI 제작 표기' }), {
      target: { value: 'AI 배경 사용' },
    })
    if (language !== null)
      fireEvent.click(
        screen.getByRole('radio', { name: new RegExp(`^${language}`, 'u') }),
      )
    const form = title.closest('form')
    if (form === null) throw new Error('missing episode form')
    fireEvent.submit(form)
    await screen.findByRole('alert')
    const init = fetchMock.mock.calls[0]?.[1] as { body: string }
    expect((JSON.parse(init.body) as { subtitle?: unknown }).subtitle).toEqual(
      expected,
    )
  })

  it('keeps the chosen subtitle language after a reload', () => {
    renderReadyForm()
    fireEvent.change(screen.getByRole('textbox', { name: '회차 제목' }), {
      target: { value: '밤' },
    })
    fireEvent.click(screen.getByRole('radio', { name: /^영어/u }))
    cleanup()
    renderReadyForm()
    expect(screen.getByRole('radio', { name: /^영어/u })).toHaveProperty(
      'checked',
      true,
    )
  })

  it('preserves the draft and unlocks submission after a network failure', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'))
    vi.stubGlobal('fetch', fetchMock)
    renderReadyForm()
    const title = screen.getByRole('textbox', { name: '회차 제목' })
    fireEvent.change(title, { target: { value: '저장할 이야기' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'AI 제작 표기' }), {
      target: { value: 'AI 배경 사용' },
    })
    const form = title.closest('form')
    if (form === null) throw new Error('missing episode form')
    fireEvent.submit(form)
    fireEvent.submit(form)
    await screen.findByRole('alert')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(title).toHaveProperty('value', '저장할 이야기')
    expect(form.getAttribute('aria-busy')).toBe('false')
    fireEvent.submit(form)
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
  })

  it('blocks submission before the API when AI disclosure is empty', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderReadyForm()
    const form = screen
      .getByRole('button', { name: '회차 추가' })
      .closest('form')
    expect(form).not.toBeNull()
    if (form !== null) fireEvent.submit(form)
    expect(screen.getByRole('alert').textContent).toContain('AI 제작 표기')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('offers only the ready upload assets supplied by the studio', () => {
    render(
      <CreateEpisodeForm
        seriesId="series_1"
        preferredAssetId="asset_ready"
        availableAssets={[
          {
            id: 'asset_ready',
            fileName: 'opening-scene.mp4',
            durationSec: 125,
            posterUrl: null,
            thumbnailUrl: 'https://cdn.example/thumb.jpg',
            spriteUrl: 'https://cdn.example/sprite.jpg',
            readyAt: '2026-08-25T00:00:00.000Z',
          },
        ]}
      />,
    )
    expect(
      screen.getByRole('radio', { name: /opening-scene\.mp4/u }),
    ).toBeDefined()
    expect(
      screen.getByRole('radio', { name: /opening-scene\.mp4/u }),
    ).toHaveProperty('checked', true)
  })
})

describe('CreateSeriesForm', () => {
  it('describes the selected format and notifies the single-page editor', () => {
    const onWorkTypeChange = vi.fn()
    render(<CreateSeriesForm onWorkTypeChange={onWorkTypeChange} />)
    const format = screen.getByRole('combobox', { name: '시리즈 형식' })
    expect(format.querySelectorAll('option')).toHaveLength(6)
    fireEvent.change(format, { target: { value: 'COMMERCIAL' } })
    expect(onWorkTypeChange).toHaveBeenCalledWith('COMMERCIAL')
    expect(
      document.getElementById(format.getAttribute('aria-describedby') ?? '')
        ?.textContent,
    ).toContain('브랜드 필름')
  })

  it('rejects whitespace-only titles and focuses the explanation', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<CreateSeriesForm />)
    const title = screen.getByRole('textbox', { name: '시리즈 제목' })
    fireEvent.change(title, { target: { value: '   ' } })
    const form = title.closest('form')
    if (form === null) throw new Error('missing series form')
    fireEvent.submit(form)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(screen.getByRole('alert'))
  })

  it('shows the server error and preserves title and format for retry', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 'E_AUTH_SESSION_EXPIRED',
              message: '로그인이 만료되었습니다. 다시 로그인해 주세요.',
            },
          }),
          { status: 401 },
        ),
      ),
    )
    render(<CreateSeriesForm />)
    const title = screen.getByRole('textbox', { name: '시리즈 제목' })
    const format = screen.getByRole('combobox', { name: '시리즈 형식' })
    fireEvent.change(title, { target: { value: '보존할 제목' } })
    fireEvent.change(format, { target: { value: 'SHORT_FORM' } })
    fireEvent.click(screen.getByRole('button', { name: '시리즈 만들기' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      '로그인이 만료',
    )
    expect(title).toHaveProperty('value', '보존할 제목')
    expect(format).toHaveProperty('value', 'SHORT_FORM')
    expect(format).toHaveProperty('disabled', false)
  })

  it('rejects a malformed success response without navigating or erasing the draft', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: 12, workType: 'UNKNOWN' }), {
          status: 201,
        }),
      ),
    )
    const onCreated = vi.fn()
    render(<CreateSeriesForm onCreated={onCreated} />)
    const title = screen.getByRole('textbox', { name: '시리즈 제목' })
    fireEvent.change(title, { target: { value: '보존할 제목' } })
    fireEvent.click(screen.getByRole('button', { name: '시리즈 만들기' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      '저장 여부',
    )
    expect(onCreated).not.toHaveBeenCalled()
    expect(router.push).not.toHaveBeenCalled()
    expect(title).toHaveProperty('value', '보존할 제목')
  })

  it('creates a work with the selected film format', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'work_1' }),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<CreateSeriesForm />)

    fireEvent.change(screen.getByRole('combobox', { name: '시리즈 형식' }), {
      target: { value: 'FILM' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: '시리즈 제목' }), {
      target: { value: '여름의 마지막 밤' },
    })
    fireEvent.click(screen.getByRole('button', { name: '시리즈 만들기' }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/series',
        expect.objectContaining({ method: 'POST' }),
      )
    })
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined
    expect(typeof request?.body).toBe('string')
    const body: unknown =
      typeof request?.body === 'string' ? JSON.parse(request.body) : null
    expect(body).toMatchObject({
      title: '여름의 마지막 밤',
      workType: 'FILM',
    })
    expect(router.push).toHaveBeenCalledWith('/studio/series/work_1')
  })

  it('hands the created title to onCreated instead of navigating', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: 'work_2',
          title: '여름의 마지막 밤',
          workType: 'FILM',
        }),
    })
    vi.stubGlobal('fetch', fetchMock)
    const onCreated = vi.fn()
    render(<CreateSeriesForm onCreated={onCreated} />)

    fireEvent.change(screen.getByRole('textbox', { name: '시리즈 제목' }), {
      target: { value: '여름의 마지막 밤' },
    })
    fireEvent.click(screen.getByRole('button', { name: '시리즈 만들기' }))

    // 다음 단계가 "어느 시리즈에 넣는지" 를 확인시켜 주는 자리라, 형식 이름이
    // 아니라 방금 입력한 제목이 넘어가야 한다.
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith({
        id: 'work_2',
        title: '여름의 마지막 밤',
        workType: 'FILM',
      })
    })
    expect(router.push).not.toHaveBeenCalled()
  })

  it.each([
    [
      'the network fails',
      () => vi.fn().mockRejectedValue(new TypeError('offline')),
    ],
    [
      'the gateway answers with HTML',
      () =>
        vi.fn().mockResolvedValue({
          ok: false,
          json: () => Promise.reject(new SyntaxError('Unexpected token <')),
        }),
    ],
  ])('recovers the submit button when %s', async (_case, makeFetch) => {
    vi.stubGlobal('fetch', makeFetch())
    render(<CreateSeriesForm />)

    fireEvent.change(screen.getByRole('textbox', { name: '시리즈 제목' }), {
      target: { value: '여름의 마지막 밤' },
    })
    fireEvent.click(screen.getByRole('button', { name: '시리즈 만들기' }))

    // "만드는 중…" 에 멈추지 않고 다시 누를 수 있어야 한다.
    expect(await screen.findByRole('alert')).not.toBeNull()
    expect(
      screen
        .getByRole('button', { name: '시리즈 만들기' })
        .hasAttribute('disabled'),
    ).toBe(false)
  })
})

describe('EditSeriesForm', () => {
  it('saves creator-facing series settings', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    render(<EditSeriesForm series={SERIES} />)
    fireEvent.change(screen.getByRole('textbox', { name: '시리즈 제목' }), {
      target: { value: '수정된 첫 번째 꿈' },
    })
    fireEvent.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/series/series_1',
        expect.objectContaining({ method: 'PATCH' }),
      )
    })
    expect(router.refresh).toHaveBeenCalledOnce()
  })
})

describe('StudioSeriesTable', () => {
  it('filters the content library without hiding management access', () => {
    render(
      <StudioSeriesTable
        series={[
          SERIES,
          {
            ...SERIES,
            id: 'series_2',
            title: '완결된 여행',
            isCompleted: true,
          },
        ]}
      />,
    )
    expect(screen.getByRole('link', { name: '첫 번째 꿈 관리' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: '완결' }))
    expect(screen.queryByText('첫 번째 꿈')).toBeNull()
    expect(screen.getByText('완결된 여행')).toBeDefined()
  })

  it('filters the dedicated library by work format', () => {
    render(
      <StudioSeriesTable
        advanced
        series={[
          SERIES,
          {
            ...SERIES,
            id: 'film_1',
            title: '독립 영화',
            workType: 'FILM',
          },
        ]}
      />,
    )

    fireEvent.change(screen.getByRole('combobox', { name: '포맷' }), {
      target: { value: 'FILM' },
    })
    expect(screen.queryByText('첫 번째 꿈')).toBeNull()
    expect(screen.getByText('독립 영화')).toBeDefined()
    expect(screen.getByText('1개 시리즈')).toBeDefined()
  })
})

describe('EpisodeTable', () => {
  it('shows all management states and publishes a draft', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'episode_1',
            status: 'PUBLISHED',
            publishAt: null,
            publishedAt: '2026-08-25T01:00:00.000Z',
          }),
      }),
    )
    render(
      <EpisodeTable
        episodes={[
          EPISODE,
          { ...EPISODE, id: 'episode_2', status: 'SCHEDULED' },
          { ...EPISODE, id: 'episode_3', status: 'PUBLISHED' },
          { ...EPISODE, id: 'episode_4', status: 'HIDDEN' },
        ]}
      />,
    )
    expect(screen.getAllByText('초안').length).toBeGreaterThan(0)
    expect(screen.getAllByText('예약').length).toBeGreaterThan(0)
    expect(screen.getAllByText('공개').length).toBeGreaterThan(0)
    expect(screen.getAllByText('숨김').length).toBeGreaterThan(0)
    const visibility = screen.getAllByRole('combobox', {
      name: '첫 번째 꿈 공개 상태',
    })[0]
    expect(visibility).toBeDefined()
    if (visibility === undefined) throw new Error('visibility control missing')
    fireEvent.change(visibility, { target: { value: 'PUBLISHED' } })
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        '/api/episodes/episode_1/publish',
        expect.objectContaining({ method: 'POST' }),
      )
    })
    expect(visibility).toHaveProperty('value', 'PUBLISHED')
    expect(router.refresh).toHaveBeenCalledOnce()
  })

  it('opens an inline scheduler and reports exact publish API errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: () =>
        Promise.resolve({
          error: {
            code: 'E_EPISODE_AI_DISCLOSURE_REQUIRED',
            message:
              'AI 제작 표기는 필수입니다. 사용한 도구와 모델을 적어주세요.',
          },
        }),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<EpisodeTable episodes={[EPISODE]} />)

    const visibility = screen.getByRole('combobox', {
      name: '첫 번째 꿈 공개 상태',
    })
    fireEvent.change(visibility, { target: { value: 'SCHEDULED' } })
    expect(screen.getByLabelText('공개 예약 시각')).toBeDefined()
    fireEvent.change(visibility, { target: { value: 'PUBLISHED' } })

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'AI 제작 표기는 필수입니다.',
      )
    })
  })

  it('renders an honest empty state', () => {
    render(<EpisodeTable episodes={[]} />)
    expect(screen.getByText('아직 회차가 없습니다')).toBeDefined()
  })

  it('filters a series library by season and keeps per-episode data access', () => {
    render(
      <EpisodeTable
        episodes={[
          EPISODE,
          { ...EPISODE, id: 'episode_2', number: 2, title: '두 번째 꿈' },
        ]}
        structure={[
          {
            id: 'episode_1',
            title: '첫 번째 꿈',
            number: 1,
            status: 'DRAFT',
            seasonNumber: 1,
            seasonTitle: null,
            thumbKey: null,
            thumbUrl: null,
            durationSec: 60,
            viewCount: '0',
            impressionCount: '0',
            likeCount: 0,
            commentCount: 0,
            shareCount: 0,
            avgWatchSec: 0,
            uniqueViewers: 0,
            completedViewers: 0,
            publishedAt: null,
            updatedAt: '2026-08-25T00:00:00.000Z',
          },
          {
            id: 'episode_2',
            title: '두 번째 꿈',
            number: 2,
            status: 'DRAFT',
            seasonNumber: 2,
            seasonTitle: null,
            thumbKey: null,
            thumbUrl: null,
            durationSec: 60,
            viewCount: '0',
            impressionCount: '0',
            likeCount: 0,
            commentCount: 0,
            shareCount: 0,
            avgWatchSec: 0,
            uniqueViewers: 0,
            completedViewers: 0,
            publishedAt: null,
            updatedAt: '2026-08-25T00:00:00.000Z',
          },
        ]}
      />,
    )
    fireEvent.change(screen.getByRole('combobox', { name: '시즌' }), {
      target: { value: '2' },
    })
    expect(screen.queryByText('첫 번째 꿈')).toBeNull()
    expect(screen.getByText('두 번째 꿈')).toBeDefined()
    expect(screen.getByRole('link', { name: '데이터' })).toBeDefined()
  })

  it('edits episode metadata from the content table', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    const view = render(<EpisodeTable episodes={[EPISODE]} />)
    fireEvent.click(view.getByRole('button', { name: '수정' }))
    fireEvent.change(view.getByRole('textbox', { name: '회차 제목' }), {
      target: { value: '새로운 첫 장면' },
    })
    fireEvent.click(view.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/episodes/episode_1',
        expect.objectContaining({ method: 'PATCH' }),
      )
    })
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined
    expect(typeof request?.body).toBe('string')
    const body: unknown =
      typeof request?.body === 'string' ? JSON.parse(request.body) : null
    expect(body).toMatchObject({
      seasonNumber: 1,
      number: 1,
    })
    expect(router.refresh).toHaveBeenCalledOnce()
  })
})

describe('StudioMediaLibrary', () => {
  it('retries a failed transcode from the persistent media library', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    render(
      <StudioMediaLibrary
        assets={[
          {
            id: 'asset_failed',
            fileName: 'failed-video.mp4',
            status: 'FAILED',
            durationSec: null,
            posterKey: null,
            posterUrl: null,
            width: null,
            height: null,
            attemptCount: 1,
            errorCode: 'E_TRANSCODE_FAILED',
            readyAt: null,
            createdAt: '2026-08-25T00:00:00.000Z',
            episode: null,
          },
        ]}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '변환 재시도' }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/assets/asset_failed/retry', {
        method: 'POST',
      })
    })
    expect(router.refresh).toHaveBeenCalledOnce()
  })
})

describe('SeriesPerformancePanel', () => {
  it('shows comparable episode metrics and links to content analytics', () => {
    render(
      <SeriesPerformancePanel
        analytics={{
          series: { id: 'series_1', title: '첫 번째 꿈' },
          totals: {
            episodes: 1,
            views: '100',
            impressions: '500',
            likes: 10,
            comments: 5,
            shares: 2,
            watchSeconds: '3000',
            uniqueViewers: 20,
            completedViewers: 8,
          },
          episodes: [
            {
              id: 'episode_1',
              title: '첫 장면',
              number: 1,
              status: 'PUBLISHED',
              seasonNumber: 1,
              seasonTitle: null,
              thumbKey: null,
              thumbUrl: null,
              durationSec: 60,
              viewCount: '100',
              impressionCount: '500',
              likeCount: 10,
              commentCount: 5,
              shareCount: 2,
              avgWatchSec: 30,
              uniqueViewers: 20,
              completedViewers: 8,
              publishedAt: '2026-08-25T00:00:00.000Z',
              updatedAt: '2026-08-25T00:00:00.000Z',
            },
          ],
        }}
      />,
    )
    expect(screen.getByText('평균 시청률 50%')).toBeDefined()
    expect(screen.getByText('기록 사용자 20명')).toBeDefined()
    expect(
      screen.getByRole('link', { name: '데이터 보기' }).getAttribute('href'),
    ).toBe('/studio/series/series_1/episodes/episode_1')
  })
})
