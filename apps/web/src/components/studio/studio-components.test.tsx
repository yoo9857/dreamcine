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

import { readDraft } from '@/src/components/upload-flow/saved-draft'
import type { StudioEpisodeAnalytics } from '@/src/services/studio/get-studio-dashboard'
import type {
  StudioWork,
  StudioWorkEpisode,
} from '@/src/services/studio/get-studio-works'

import { AiDisclosureField } from './AiDisclosureField'
import { CreateEpisodeForm } from './CreateEpisodeForm'
import { CreateSeriesForm } from './CreateSeriesForm'
import { EpisodeList } from './EpisodeList'
import { EpisodeState } from './EpisodeState'
import { SeriesPerformancePanel } from './SeriesPerformancePanel'
import { StudioMediaLibrary } from './StudioMediaLibrary'
import { StudioShell } from './StudioShell'
import { StudioWorks } from './StudioWorks'
import { WorkForm } from './WorkForm'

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
  it('marks the works page and offers one way to upload', () => {
    navigation.pathname = '/studio/series/series_1'
    render(
      <StudioShell displayName="Hanbin" handle="hanbin9857">
        <p>내용</p>
      </StudioShell>,
    )
    expect(
      screen
        .getByRole('link', { name: '내 작품' })
        .getAttribute('aria-current'),
    ).toBe('page')
    expect(
      screen
        .getAllByRole('link', { name: '올리기' })
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/upload'])
  })

  it('does not lead someone without works to the works page', () => {
    navigation.pathname = '/upload'
    render(
      <StudioShell displayName="새 사람" handle="newcomer" creator={false}>
        <p>내용</p>
      </StudioShell>,
    )
    expect(screen.queryByRole('link', { name: '내 작품' })).toBeNull()
    expect(screen.queryByRole('link', { name: '올리기' })).toBeNull()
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

describe('WorkForm', () => {
  function bodies(fetchMock: ReturnType<typeof vi.fn>): unknown[] {
    return fetchMock.mock.calls.map((call) => {
      const [path, init] = call as [string, RequestInit]
      return {
        path,
        ...(JSON.parse(init.body as string) as Record<string, unknown>),
      }
    })
  }

  it('saves the settings of a series', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    render(<WorkForm series={SERIES} />)
    fireEvent.change(screen.getByRole('textbox', { name: '제목' }), {
      target: { value: '수정된 첫 번째 꿈' },
    })
    fireEvent.click(screen.getByRole('checkbox', { name: '완결된 작품' }))
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))
    await waitFor(() => {
      expect(screen.getByText('저장했어요')).toBeDefined()
    })
    expect(bodies(fetchMock)).toMatchObject([
      {
        path: '/api/series/series_1',
        title: '수정된 첫 번째 꿈',
        isCompleted: true,
        commentsOff: false,
      },
    ])
    expect(router.refresh).toHaveBeenCalledOnce()
  })

  it('saves a single film to the work and its video at once', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    render(<WorkForm series={{ ...SERIES, workType: 'FILM' }} only={EPISODE} />)
    expect(screen.queryByRole('checkbox', { name: '완결된 작품' })).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: '제목' }), {
      target: { value: '비단의 시간' },
    })
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
    expect(bodies(fetchMock)).toMatchObject([
      { path: '/api/series/series_1', title: '비단의 시간' },
      {
        path: '/api/episodes/episode_1',
        title: '비단의 시간',
        description: SERIES.synopsis,
        aiDisclosure: EPISODE.aiDisclosure,
      },
    ])
  })

  it('keeps the words on screen and says why saving failed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () =>
          Promise.resolve({
            error: { code: 'E_VALIDATION', message: '제목이 너무 길어요.' },
          }),
      }),
    )
    render(<WorkForm series={SERIES} />)
    fireEvent.change(screen.getByRole('textbox', { name: '제목' }), {
      target: { value: '바꾼 제목' },
    })
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      '제목이 너무 길어요.',
    )
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveProperty(
      'value',
      '바꾼 제목',
    )
    expect(router.refresh).not.toHaveBeenCalled()
  })
})

const WORK_EPISODE: StudioWorkEpisode = {
  id: 'episode_1',
  title: '첫 장면',
  status: 'PUBLISHED',
  publishAt: null,
  assetId: 'asset_1',
  assetStatus: 'READY',
  number: 1,
  season: 1,
  thumbUrl: null,
  durationSec: 60,
}

const WORK: StudioWork = {
  id: 'series_1',
  title: '붉은 용의 밤',
  workType: 'SERIES',
  coverUrl: null,
  isCompleted: false,
  totalViews: '1200',
  updatedAt: '2026-08-25T00:00:00.000Z',
  counts: { PUBLISHED: 1 },
  recent: [WORK_EPISODE],
}

const FILM: StudioWork = {
  ...WORK,
  id: 'film_1',
  title: '비단의 시간',
  workType: 'FILM',
  totalViews: '9000',
  recent: [{ ...WORK_EPISODE, id: 'episode_9', title: '비단의 시간' }],
}

describe('StudioWorks', () => {
  function titles(): (string | null)[] {
    return screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent)
  }

  it('leads a series to its next episode and lets a film change state in place', () => {
    render(<StudioWorks works={[WORK, FILM]} loose={[]} />)
    expect(
      screen
        .getByRole('link', { name: /2화\s*올리기: 붉은 용의 밤/u })
        .getAttribute('href'),
    ).toBe('/upload?series=series_1')
    expect(
      screen
        .getAllByRole('combobox')
        .map((control) => control.getAttribute('aria-label')),
    ).toEqual(['비단의 시간 공개 상태'])
  })

  it('does not offer another episode of a finished series', () => {
    render(<StudioWorks works={[{ ...WORK, isCompleted: true }]} loose={[]} />)
    expect(screen.queryByRole('link', { name: /올리기/u })).toBeNull()
  })

  it('shows filters, search and sorting only once there is enough to sort', () => {
    const more = ['가', '나', '다'].map((title, index) => ({
      ...FILM,
      id: `more_${String(index)}`,
      title,
      totalViews: '1',
      counts: { HIDDEN: 1 },
      recent: [{ ...WORK_EPISODE, id: `more_e_${String(index)}`, title }],
    }))
    const view = render(<StudioWorks works={[WORK, FILM]} loose={[]} />)
    expect(screen.queryByRole('searchbox')).toBeNull()

    view.rerender(<StudioWorks works={[WORK, FILM, ...more]} loose={[]} />)
    fireEvent.change(screen.getByRole('combobox', { name: '정렬' }), {
      target: { value: 'VIEWS' },
    })
    expect(titles().slice(0, 2)).toEqual(['비단의 시간', '붉은 용의 밤'])
    fireEvent.click(screen.getByRole('button', { name: '비공개 3' }))
    expect(titles()).toEqual(['가', '나', '다'])
    fireEvent.click(screen.getByRole('button', { name: '전체 5' }))
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: '첫 장면' },
    })
    expect(titles()).toEqual(['붉은 용의 밤'])
  })

  it('hands an unfinished video to the upload page without another draft', () => {
    window.localStorage.setItem(
      'ilog:upload-draft',
      JSON.stringify({
        fileName: '다른 영상.mp4',
        fileSize: 1,
        draft: { title: '다른 제목', tools: [], tags: [] },
        cover: null,
      }),
    )
    const assign = vi.fn()
    vi.stubGlobal('location', { assign })
    render(
      <StudioWorks
        works={[]}
        loose={[
          {
            assetId: 'asset_7',
            fileName: '가을 바람_최종.mp4',
            status: 'READY',
            coverUrl: null,
            durationSec: 10,
            createdAt: '2026-08-25T00:00:00.000Z',
          },
        ]}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '이어서 쓰기' }))
    expect(assign).toHaveBeenCalledWith('/upload')
    expect(window.localStorage.getItem('aidream:processing-asset')).toBe(
      'asset_7',
    )
    expect(readDraft()).toMatchObject({
      fileName: '가을 바람_최종.mp4',
      draft: { title: '가을 바람 최종' },
    })
    window.localStorage.clear()
  })
})

describe('EpisodeState', () => {
  const READY = { ...WORK_EPISODE, status: 'DRAFT' as const }

  it('publishes in place and shows the new state right away', async () => {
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
    render(<EpisodeState episode={READY} />)
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'PUBLIC' },
    })
    expect(await screen.findByText('공개')).toBeDefined()
    expect(fetch).toHaveBeenCalledWith(
      '/api/episodes/episode_1/publish',
      expect.objectContaining({ body: '{"action":"PUBLISH"}' }),
    )
    expect(router.refresh).toHaveBeenCalledOnce()
  })

  it('shows a hidden episode again with the matching action', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: () => Promise.resolve(null),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<EpisodeState episode={{ ...READY, status: 'HIDDEN' }} />)
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'PUBLIC' },
    })
    await screen.findByRole('alert')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/episodes/episode_1/publish',
      expect.objectContaining({ body: '{"action":"UNHIDE"}' }),
    )
  })

  it('schedules in place, refuses the past and repeats the reason of the server', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: () =>
        Promise.resolve({
          error: {
            code: 'E_EPISODE_AI_DISCLOSURE_REQUIRED',
            message: 'AI 제작 표기는 필수입니다.',
          },
        }),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<EpisodeState episode={READY} />)
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'LATER' },
    })
    const time = screen.getByLabelText('공개할 시각')
    fireEvent.change(time, { target: { value: '2020-01-01T10:00' } })
    fireEvent.click(screen.getByRole('button', { name: '예약하기' }))
    expect(screen.getByRole('alert').textContent).toContain('뒤의 시각')
    expect(fetchMock).not.toHaveBeenCalled()

    fireEvent.change(time, { target: { value: '2099-01-01T10:00' } })
    fireEvent.click(screen.getByRole('button', { name: '예약하기' }))
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        'AI 제작 표기는 필수입니다.',
      )
    })
  })

  it('offers no choice the server would refuse', () => {
    const view = render(
      <EpisodeState
        episode={{ ...READY, status: 'SCHEDULED', assetStatus: 'TRANSCODING' }}
      />,
    )
    expect(screen.getByText('변환 중')).toBeDefined()
    expect(screen.queryByRole('combobox')).toBeNull()
    view.rerender(
      <EpisodeState episode={{ ...READY, assetStatus: 'FAILED' }} />,
    )
    expect(screen.getByRole('button', { name: '다시 변환하기' })).toBeDefined()
    expect(screen.queryByRole('combobox')).toBeNull()
  })
})

const FACTS: StudioEpisodeAnalytics = {
  id: 'episode_1',
  title: '첫 번째 꿈',
  number: 1,
  status: 'PUBLISHED',
  seasonNumber: 1,
  seasonTitle: null,
  thumbKey: null,
  thumbUrl: null,
  assetStatus: 'READY',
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
}

describe('EpisodeList', () => {
  it('puts the newest season and episode first', () => {
    render(
      <EpisodeList
        episodes={[
          EPISODE,
          { ...EPISODE, id: 'episode_2', number: 2, title: '두 번째 꿈' },
          { ...EPISODE, id: 'episode_3', number: 1, title: '새 시즌' },
        ]}
        structure={[
          FACTS,
          { ...FACTS, id: 'episode_2', number: 2 },
          { ...FACTS, id: 'episode_3', seasonNumber: 2 },
        ]}
      />,
    )
    expect(
      screen.getAllByRole('heading').map((heading) => heading.textContent),
    ).toEqual([
      '시즌 2',
      '1화 새 시즌',
      '시즌 1',
      '2화 두 번째 꿈',
      '1화 첫 번째 꿈',
    ])
  })

  it('says so when there is nothing yet', () => {
    render(<EpisodeList episodes={[]} structure={[]} />)
    expect(screen.getByText('아직 영상이 없어요.')).toBeDefined()
  })

  it('edits an episode where it stands', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    render(<EpisodeList episodes={[EPISODE]} structure={[FACTS]} />)
    fireEvent.click(screen.getByRole('button', { name: /고치기/u }))
    fireEvent.change(screen.getByRole('textbox', { name: '제목' }), {
      target: { value: '새로운 첫 장면' },
    })
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/episodes/episode_1',
        expect.objectContaining({ method: 'PATCH' }),
      )
    })
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined
    expect(JSON.parse(request?.body as string)).toMatchObject({
      seasonNumber: 1,
      number: 1,
      title: '새로운 첫 장면',
    })
    expect(router.refresh).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: '저장하기' })).toBeNull()
  })

  it('asks before deleting an episode', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('confirm', confirm)
    render(<EpisodeList episodes={[EPISODE]} structure={[FACTS]} />)
    fireEvent.click(screen.getByRole('button', { name: /고치기/u }))
    fireEvent.click(screen.getByRole('button', { name: '삭제하기' }))
    expect(fetchMock).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '삭제하기' }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/episodes/episode_1', {
        method: 'DELETE',
      })
    })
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
    fireEvent.click(screen.getByRole('button', { name: '다시 변환하기' }))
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
          episodes: [FACTS],
        }}
      />,
    )
    expect(screen.getByText('전체의 50%')).toBeDefined()
    expect(screen.getAllByText('40%')).toHaveLength(2)
    expect(
      screen.getByRole('link', { name: /첫 번째 꿈/u }).getAttribute('href'),
    ).toBe('/studio/series/series_1/episodes/episode_1')
  })
})
