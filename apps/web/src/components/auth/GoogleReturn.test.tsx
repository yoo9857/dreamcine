// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import React, { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { startGoogleSignIn } from '@/src/lib/google-sign-in'

import { GoogleReturn } from './GoogleReturn'
import { LoginForm } from './LoginForm'
import { SignupForm } from './SignupForm'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('next-auth/react', () => ({ signIn: vi.fn() }))

type Reply = readonly [status: number, body: unknown]

function stubGoogle(...replies: readonly Reply[]) {
  const left = [...replies]
  const sent: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const wanted = new URL(url, 'http://localhost').searchParams.get('wanted')
      let [status, body]: Reply = [200, { handle: wanted, available: true }]
      if (url === '/api/auth/google') {
        sent.push(JSON.parse(init?.body as string))
        ;[status, body] = left.shift() ?? [500, {}]
      }
      return Promise.resolve({
        ok: status < 400,
        status,
        json: () => Promise.resolve(body),
      })
    }),
  )
  return sent
}

/** jsdom 은 화면을 옮기지 못하므로 주소만 적어 둔다. */
function watchLeaving() {
  const replace = vi.fn()
  const { origin, pathname, hash } = window.location
  vi.stubGlobal('location', { origin, pathname, hash, replace })
  return replace
}

async function comeBack(next?: string): Promise<void> {
  const page = new URL(
    await startGoogleSignIn('web-client', {
      locale: 'ko',
      ...(next === undefined ? {} : { next }),
    }),
  )
  window.history.replaceState(
    null,
    '',
    `/login/google#id_token=signed&state=${page.searchParams.get('state') ?? ''}`,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('Google 에서 돌아온 화면', () => {
  it('가입한 사람은 보던 곳으로 들여보내고 토큰을 주소에서 지운다', async () => {
    const sent = stubGoogle([200, { status: 'SIGNED_IN' }])
    await comeBack('/watch/e1')
    const leave = watchLeaving()
    render(
      <StrictMode>
        <GoogleReturn />
      </StrictMode>,
    )
    await waitFor(() => {
      expect(leave).toHaveBeenCalledWith('/watch/e1')
    })
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ identityToken: 'signed' })
  })

  it('처음 온 사람에게는 이메일과 비밀번호를 묻지 않는다', async () => {
    const sent = stubGoogle(
      [200, { status: 'PROFILE_REQUIRED', email: 'new@gmail.com' }],
      [200, { status: 'SIGNED_IN' }],
    )
    await comeBack()
    const leave = watchLeaving()
    render(<GoogleReturn />)

    expect(
      await screen.findByText('new@gmail.com 계정으로 가입해요.'),
    ).toBeDefined()
    expect(screen.queryByLabelText('이메일')).toBeNull()
    expect(screen.queryByLabelText('비밀번호')).toBeNull()
    fireEvent.change(screen.getByLabelText('이름'), {
      target: { value: '오한빈' },
    })
    fireEvent.change(screen.getByLabelText('생년월일'), {
      target: { value: '19950615' },
    })
    fireEvent.click(screen.getByRole('button', { name: '가입하기' }))
    expect(await screen.findByText('동의해야 가입할 수 있어요.')).toBeDefined()
    expect(sent).toHaveLength(1)

    fireEvent.click(screen.getByRole('checkbox', { name: /이용약관/u }))
    fireEvent.click(screen.getByRole('button', { name: '가입하기' }))
    await waitFor(() => {
      expect(leave).toHaveBeenCalledWith('/browse')
    })
    expect(sent[1]).toMatchObject({
      identityToken: 'signed',
      profile: {
        displayName: '오한빈',
        birthDate: '1995-06-15',
        acceptTerms: true,
        marketingConsent: false,
      },
    })
    expect(JSON.stringify(sent[1])).not.toContain('password')
  })

  it('같은 이메일의 계정이 있으면 비밀번호로 로그인하라고 알린다', async () => {
    stubGoogle([409, { error: { code: 'E_USER_EMAIL_TAKEN', message: 'x' } }])
    await comeBack()
    render(<GoogleReturn />)
    expect(await screen.findByText(/비밀번호로 로그인해 주세요/u)).toBeDefined()
    expect(window.location.hash).toBe('')
  })

  it('우리가 시작하지 않은 답은 서버로 보내지 않는다', async () => {
    const sent = stubGoogle()
    window.history.replaceState(null, '', '/login/google#id_token=x&state=y')
    render(<GoogleReturn />)
    expect(await screen.findByRole('alert')).toBeDefined()
    expect(sent).toHaveLength(0)
  })
})

describe('Google 단추', () => {
  it('켜 둔 서버에서만 로그인과 가입 화면에 보인다', () => {
    const name = 'Google로 계속하기'
    const { rerender } = render(<LoginForm />)
    expect(screen.queryByRole('button', { name })).toBeNull()
    rerender(<LoginForm googleClientId="web-client" />)
    expect(screen.getByRole('button', { name })).toBeDefined()
    rerender(<SignupForm />)
    expect(screen.queryByRole('button', { name })).toBeNull()
    rerender(<SignupForm googleClientId="web-client" />)
    expect(screen.getByRole('button', { name })).toBeDefined()
  })
})
