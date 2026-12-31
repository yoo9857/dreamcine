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

import { SignupForm } from './SignupForm'

const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
}))
const signIn = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', () => ({ useRouter: () => navigation }))
vi.mock('next-auth/react', () => ({ signIn }))

interface Reply {
  readonly status?: number
  readonly body?: unknown
}

/** 주소마다 답을 정한다. 아이디 확인은 기본으로 "그대로 쓸 수 있다" 고 답한다. */
function stubFetch(replies: Readonly<Record<string, Reply>>) {
  const mock = vi.fn((url: string, _init?: RequestInit) => {
    const path = url.split('?')[0] ?? url
    const wanted = new URL(url, 'http://localhost').searchParams.get('wanted')
    const reply =
      replies[path] ??
      (path === '/api/auth/handle'
        ? { body: { handle: wanted, available: true } }
        : {})
    const status = reply.status ?? 200
    return Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(reply.body ?? {}),
    })
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

function sentTo(mock: ReturnType<typeof stubFetch>, path: string): unknown[] {
  return mock.mock.calls
    .filter(([url]) => url === path)
    .map(([, init]) => JSON.parse(init?.body as string) as unknown)
}

function type(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function fill(email = 'viewer@mail.ilog.info'): void {
  type('이메일', email)
  type('비밀번호', 'safe-password-123')
  type('이름', '오한빈')
  type('생년월일', '19950615')
  fireEvent.click(screen.getByRole('checkbox', { name: /이용약관/u }))
}

function submit(): void {
  fireEvent.click(screen.getByRole('button', { name: '가입하기' }))
}

const CREATED = {
  '/api/auth/signup': {
    status: 201,
    body: { id: 'user_1', verificationEmailSent: true },
  },
}

function verifiedInAnotherTab(): void {
  act(() => {
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'ilog:email-verification-complete',
        newValue: JSON.stringify({ userId: 'user_1' }),
      }),
    )
  })
}

beforeEach(() => {
  navigation.replace.mockReset()
  navigation.refresh.mockReset()
  signIn.mockReset()
  signIn.mockResolvedValue({ ok: true, status: 200, error: undefined })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('SignupForm', () => {
  it('한 화면에서 받고, 묻지 않은 성별·이용 목적·국가는 보내지 않는다', async () => {
    const fetchMock = stubFetch(CREATED)
    render(<SignupForm plan="ads-standard" />)

    expect(screen.getByTestId('selected-plan').textContent).toContain(
      '광고형 스탠다드',
    )
    expect(screen.queryByRole('button', { name: '다음' })).toBeNull()
    fill()
    expect(screen.getByText('1995년 6월 15일')).toBeTruthy()
    expect(screen.getByTestId('signup-handle').textContent).toContain(
      '@ohhanbin',
    )
    submit()

    expect(await screen.findByText('메일을 확인해 주세요')).toBeTruthy()
    expect(sentTo(fetchMock, '/api/auth/signup')).toEqual([
      {
        email: 'viewer@mail.ilog.info',
        password: 'safe-password-123',
        displayName: '오한빈',
        birthDate: '1995-06-15',
        handle: 'ohhanbin',
        acceptTerms: true,
        marketingConsent: false,
        plan: 'ads-standard',
        lang: 'ko',
        market: 'kr',
      },
    ])
  })

  it('이미 쓰는 아이디면 서버가 고른 빈 아이디로 가입한다', async () => {
    const fetchMock = stubFetch({
      ...CREATED,
      '/api/auth/handle': { body: { handle: 'ohhanbin2', available: false } },
    })
    render(<SignupForm />)
    fill()
    submit()

    await screen.findByText('메일을 확인해 주세요')
    expect(sentTo(fetchMock, '/api/auth/signup')[0]).toMatchObject({
      handle: 'ohhanbin2',
    })
  })

  it('자동 아이디가 같은 순간에 겹치면 묻지 않고 바꿔서 가입한다', async () => {
    const fetchMock = stubFetch(CREATED)
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      const wanted = new URL(url, 'http://localhost').searchParams.get('wanted')
      const taken =
        url === '/api/auth/signup' &&
        (JSON.parse(init?.body as string) as { handle: string }).handle ===
          'ohhanbin'
      return Promise.resolve({
        ok: !taken,
        status: taken ? 409 : 200,
        json: () =>
          Promise.resolve(
            taken
              ? { error: { code: 'E_USER_HANDLE_TAKEN', message: 'taken' } }
              : wanted === null
                ? CREATED['/api/auth/signup'].body
                : { handle: wanted, available: true },
          ),
      })
    })
    render(<SignupForm />)
    fill()
    submit()

    await screen.findByText('메일을 확인해 주세요')
    expect(screen.getByText(/@ohhanbin\d{4} 로 정했어요/u)).toBeTruthy()
    expect(sentTo(fetchMock, '/api/auth/signup')).toHaveLength(2)
  })

  it('아이디를 직접 바꾸면 적은 그대로 보낸다', async () => {
    const fetchMock = stubFetch(CREATED)
    render(<SignupForm />)
    fill()
    fireEvent.click(screen.getByRole('button', { name: '바꾸기' }))
    type('아이디', 'hanbin_films')
    submit()

    await screen.findByText('메일을 확인해 주세요')
    expect(sentTo(fetchMock, '/api/auth/signup')[0]).toMatchObject({
      handle: 'hanbin_films',
    })
  })

  it('빠진 곳을 우리말로 알려 주고 보내지 않는다', async () => {
    const fetchMock = stubFetch({})
    render(<SignupForm />)
    type('생년월일', '19951340')
    submit()

    expect(await screen.findByText('이메일 주소를 확인해 주세요.')).toBeTruthy()
    expect(screen.getByText('비밀번호는 10자 이상이어야 해요.')).toBeTruthy()
    expect(screen.getByText('이름을 적어 주세요.')).toBeTruthy()
    expect(screen.getByText('생년월일 8자리를 확인해 주세요.')).toBeTruthy()
    expect(screen.getByText('동의해야 가입할 수 있어요.')).toBeTruthy()
    expect(sentTo(fetchMock, '/api/auth/signup')).toEqual([])
  })

  it('다른 탭에서 메일을 확인하면 비밀번호를 다시 묻지 않고 가려던 곳으로 간다', async () => {
    stubFetch(CREATED)
    render(<SignupForm nextPath="/upload" />)
    fill()
    submit()
    await screen.findByText('메일을 확인해 주세요')

    verifiedInAnotherTab()
    verifiedInAnotherTab()

    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith('/upload')
    })
    expect(signIn).toHaveBeenCalledOnce()
    expect(signIn).toHaveBeenCalledWith('credentials', {
      email: 'viewer@mail.ilog.info',
      password: 'safe-password-123',
      redirect: false,
    })
  })

  it('다른 기기에서 확인했으면 버튼으로 들어가고, 확인 전이면 알려 준다', async () => {
    stubFetch(CREATED)
    render(<SignupForm nextPath="//evil.test" />)
    fill('viewer@naver.com')
    submit()
    expect(
      (
        await screen.findByRole('link', { name: '네이버 메일 열기' })
      ).getAttribute('href'),
    ).toBe('https://mail.naver.com')

    signIn.mockResolvedValueOnce({ ok: false, status: 401, error: 'x' })
    fireEvent.click(screen.getByRole('button', { name: '메일에서 확인했어요' }))
    expect(await screen.findByText(/아직 확인 전이에요/u)).toBeTruthy()
    expect(navigation.replace).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '메일에서 확인했어요' }))
    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith('/browse')
    })
  })

  it('메일을 보내지 못했으면 가입이 끝난 것처럼 말하지 않는다', async () => {
    stubFetch({
      '/api/auth/signup': {
        status: 201,
        body: { id: 'user_2', verificationEmailSent: false },
      },
    })
    render(<SignupForm />)
    fill()
    submit()

    expect(await screen.findByText('확인 메일을 보내지 못했어요')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다시 보내기' }))
    expect(await screen.findByText('메일을 확인해 주세요')).toBeTruthy()
  })

  it('이미 가입한 이메일이면 로그인과 메일 다시 받기를 바로 준다', async () => {
    const fetchMock = stubFetch({
      '/api/auth/signup': {
        status: 409,
        body: { error: { code: 'E_USER_EMAIL_TAKEN', message: 'taken' } },
      },
    })
    render(<SignupForm nextPath="/upload" />)
    fill()
    submit()

    expect(await screen.findByText('이미 가입한 이메일이에요.')).toBeTruthy()
    expect(
      screen
        .getAllByRole('link', { name: '로그인' })
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/login?next=%2Fupload', '/login?next=%2Fupload'])
    fireEvent.click(
      screen.getByRole('button', { name: '확인 메일 다시 보내기' }),
    )
    expect(await screen.findByText('메일을 확인해 주세요')).toBeTruthy()
    expect(sentTo(fetchMock, '/api/auth/verification/resend')).toEqual([
      { email: 'viewer@mail.ilog.info' },
    ])
  })
})
