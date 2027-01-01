'use client'

import React, { useState, type ReactNode } from 'react'

import { startGoogleSignIn } from '@/src/lib/google-sign-in'

import { useFormReady } from './early-input'

/** Google 이 정한 표시. 색은 `auth-login.css` 에 있고, 색과 모양을 바꾸지 않는다. */
function GoogleMark(): ReactNode {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path
        className="red"
        d="M24,9.5c3.54,0 6.71,1.22 9.21,3.6l6.85,-6.85C35.9,2.38 30.47,0 24,0 14.62,0 6.51,5.38 2.56,13.22l7.98,6.19C12.43,13.72 17.74,9.5 24,9.5z"
      />
      <path
        className="blue"
        d="M46.98,24.55c0,-1.57 -0.15,-3.09 -0.38,-4.55H24v9.02h12.94c-0.58,2.96 -2.26,5.48 -4.78,7.18l7.73,6c4.51,-4.18 7.09,-10.36 7.09,-17.65z"
      />
      <path
        className="yellow"
        d="M10.53,28.59c-0.48,-1.45 -0.76,-2.99 -0.76,-4.59s0.27,-3.14 0.76,-4.59l-7.98,-6.19C0.92,16.46 0,20.12 0,24c0,3.88 0.92,7.54 2.56,10.78l7.97,-6.19z"
      />
      <path
        className="green"
        d="M24,48c6.48,0 11.93,-2.13 15.89,-5.81l-7.73,-6c-2.15,1.45 -4.92,2.3 -8.16,2.3 -6.26,0 -11.57,-4.22 -13.47,-9.91l-7.98,6.19C6.51,42.62 14.62,48 24,48z"
      />
    </svg>
  )
}

export function GoogleButton({
  clientId,
  locale,
  next,
}: {
  readonly clientId: string
  readonly locale: 'ko' | 'en'
  readonly next?: string
}): ReactNode {
  const ready = useFormReady()
  const [failed, setFailed] = useState(false)

  async function open(): Promise<void> {
    setFailed(false)
    try {
      window.location.assign(
        await startGoogleSignIn(clientId, {
          locale,
          ...(next === undefined ? {} : { next }),
        }),
      )
    } catch {
      // 저장소를 막아 둔 브라우저에서는 돌아온 답을 확인할 수 없어 시작하지 않는다.
      setFailed(true)
    }
  }

  return (
    <div className="ilog-login-google">
      <button type="button" disabled={!ready} onClick={() => void open()}>
        <GoogleMark />
        {locale === 'en' ? 'Continue with Google' : 'Google로 계속하기'}
      </button>
      {failed ? (
        <p role="alert">
          {locale === 'en'
            ? 'This browser blocks Google sign-in. Please use your email.'
            : '이 브라우저에서는 Google 로그인을 쓸 수 없어요. 이메일로 이어서 해 주세요.'}
        </p>
      ) : null}
      <div className="ilog-login-divider">
        <span>{locale === 'en' ? 'or with email' : '또는 이메일로'}</span>
      </div>
    </div>
  )
}
