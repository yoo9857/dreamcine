'use client'

import { Spinner } from '@aidream/ui'
import Link from 'next/link'
import React, { useEffect, useRef, useState, type ReactNode } from 'react'

import { readApiError, staticMessageFor } from '@/src/lib/error-messages'
import { readGoogleReply, type GoogleReply } from '@/src/lib/google-sign-in'
import { safeNextPath } from '@/src/lib/next-path'

import { SignupForm, type GoogleSignup } from './SignupForm'

type Answered = Extract<GoogleReply, { status: 'ok' }>
type View =
  | { readonly kind: 'checking' }
  | { readonly kind: 'signup'; readonly google: GoogleSignup; next?: string }
  | { readonly kind: 'failed'; readonly message: string }

const COPY = {
  ko: {
    checking: 'Google 계정을 확인하고 있어요…',
    failed: 'Google로 로그인하지 못했어요',
    cancelled: '계정을 고르지 않고 돌아왔어요.',
    broken: '로그인 화면에서 다시 시작해 주세요.',
    taken:
      '같은 이메일로 만든 계정이 이미 있어요. 이메일과 비밀번호로 로그인해 주세요.',
    back: '로그인으로 돌아가기',
  },
  en: {
    checking: 'Checking your Google account…',
    failed: 'Google sign-in did not finish',
    cancelled: 'No account was chosen.',
    broken: 'Please start again from the sign-in page.',
    taken:
      'An account with this email already exists. Please sign in with your email and password.',
    back: 'Back to sign in',
  },
} as const

async function signIn(answered: Answered): Promise<View | null> {
  const copy = COPY[answered.locale]
  const response = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      identityToken: answered.identityToken,
      nonce: answered.nonce,
    }),
  }).catch(() => null)
  const body: unknown = await response?.json().catch(() => null)
  if (response?.ok !== true) {
    const problem = readApiError(body)
    return {
      kind: 'failed',
      message:
        problem?.code === 'E_USER_EMAIL_TAKEN'
          ? copy.taken
          : (problem?.message ?? staticMessageFor('E_INTERNAL')),
    }
  }
  const reply = body as { status?: string; email?: string }
  if (reply.status !== 'PROFILE_REQUIRED') return null
  return {
    kind: 'signup',
    google: {
      email: reply.email ?? '',
      identityToken: answered.identityToken,
      nonce: answered.nonce,
    },
    ...(answered.next === undefined ? {} : { next: answered.next }),
  }
}

/** Google 에서 돌아온 사람을 들여보내거나, 처음이면 남은 것만 묻는다. */
export function GoogleReturn(): ReactNode {
  const [view, setView] = useState<View>({ kind: 'checking' })
  const [locale, setLocale] = useState<'ko' | 'en'>('ko')
  const read = useRef(false)

  useEffect(() => {
    if (read.current) return
    read.current = true
    const reply = readGoogleReply(window.location.hash)
    // 토큰이 주소창과 방문 기록에 남지 않게 한다.
    window.history.replaceState(null, '', window.location.pathname)
    setLocale(reply.locale)
    if (reply.status !== 'ok') {
      setView({ kind: 'failed', message: COPY[reply.locale][reply.status] })
      return
    }
    void signIn(reply).then((next) => {
      if (next !== null) setView(next)
      else window.location.replace(safeNextPath(reply.next) ?? '/browse')
    })
  }, [])

  const copy = COPY[locale]
  if (view.kind === 'signup') {
    return (
      <SignupForm
        google={view.google}
        locale={locale}
        {...(view.next === undefined ? {} : { nextPath: view.next })}
      />
    )
  }
  if (view.kind === 'checking') {
    return (
      <p className="ilog-login-google-wait" role="status">
        <Spinner /> {copy.checking}
      </p>
    )
  }
  return (
    <section className="ilog-login-form ilog-signup-form">
      <header className="ilog-login-form-heading">
        <h1>{copy.failed}</h1>
        <p role="alert">{view.message}</p>
      </header>
      <Link
        href={locale === 'en' ? '/login?lang=en' : '/login'}
        className="ilog-login-signup-link"
      >
        {copy.back}
      </Link>
    </section>
  )
}
