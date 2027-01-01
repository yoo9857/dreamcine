// @vitest-environment jsdom

import { act, cleanup } from '@testing-library/react'
import React, { type ReactElement } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LoginForm } from './LoginForm'
import { ResetPasswordForm } from './ResetPasswordForm'
import { SignupForm } from './SignupForm'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('next-auth/react', () => ({ signIn: vi.fn() }))

let root: Root | null = null

/** 서버가 그린 화면에 먼저 적고, 그다음 화면을 살린다. */
function typeBeforeReady(
  form: ReactElement,
  typed: Readonly<Record<string, string>>,
): { readonly submitWasOff: boolean } {
  const container = document.createElement('div')
  container.innerHTML = renderToString(form)
  document.body.append(container)
  for (const [name, value] of Object.entries(typed)) field(name).value = value
  const submitWasOff = submitButton().disabled
  act(() => {
    root = hydrateRoot(container, form)
  })
  return { submitWasOff }
}

function field(name: string): HTMLInputElement {
  const found = document.querySelector<HTMLInputElement>(
    `input[name="${name}"]`,
  )
  if (found === null) throw new Error(`no field ${name}`)
  return found
}

function submitButton(): HTMLButtonElement {
  const found = document.querySelector<HTMLButtonElement>(
    'button[type="submit"]',
  )
  if (found === null) throw new Error('no submit button')
  return found
}

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  root = null
  cleanup()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

describe('화면이 준비되기 전의 입력', () => {
  it('제출 단추가 꺼져 있어 비밀번호가 주소에 실리지 않는다', () => {
    for (const form of [
      <SignupForm key="signup" />,
      <LoginForm key="login" />,
      <ResetPasswordForm key="reset" token="reset-token" />,
    ]) {
      const { submitWasOff } = typeBeforeReady(form, {})
      expect(submitWasOff).toBe(true)
      expect(submitButton().disabled).toBe(false)
      act(() => {
        root?.unmount()
      })
      document.body.replaceChildren()
    }
  })

  it('가입 화면에 먼저 적은 글자를 지우지 않는다', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
    typeBeforeReady(<SignupForm />, {
      email: 'viewer@mail.dreamfixo.com',
      password: 'safe-password-123',
      displayName: '오한빈',
      birthDate: '1995-06-15',
    })

    expect(field('email').value).toBe('viewer@mail.dreamfixo.com')
    expect(field('password').value).toBe('safe-password-123')
    expect(field('displayName').value).toBe('오한빈')
    expect(field('birthDate').value).toBe('19950615')
    expect(document.body.textContent).toContain('@ohhanbin')
  })

  it('로그인 화면에 먼저 적은 글자를 지우지 않는다', () => {
    typeBeforeReady(<LoginForm />, {
      email: 'viewer_01',
      password: 'safe-password-123',
    })

    expect(field('email').value).toBe('viewer_01')
    expect(field('password').value).toBe('safe-password-123')
  })
})
