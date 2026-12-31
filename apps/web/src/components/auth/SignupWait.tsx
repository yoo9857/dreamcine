'use client'

import { Button } from '@aidream/ui'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { signupCopy, type SignupLocale } from './signup-copy'

const VERIFICATION_EVENT_KEY = 'ilog:email-verification-complete'
const VERIFICATION_CHANNEL = 'ilog-email-verification'

const MAILBOXES: Readonly<
  Record<string, { ko: string; en: string; href: string }>
> = {
  'naver.com': {
    ko: '네이버 메일',
    en: 'Naver Mail',
    href: 'https://mail.naver.com',
  },
  'gmail.com': { ko: 'Gmail', en: 'Gmail', href: 'https://mail.google.com' },
  'daum.net': {
    ko: '다음 메일',
    en: 'Daum Mail',
    href: 'https://mail.daum.net',
  },
  'hanmail.net': {
    ko: '다음 메일',
    en: 'Daum Mail',
    href: 'https://mail.daum.net',
  },
  'kakao.com': {
    ko: '카카오메일',
    en: 'Kakao Mail',
    href: 'https://mail.kakao.com',
  },
  'nate.com': {
    ko: '네이트 메일',
    en: 'Nate Mail',
    href: 'https://mail.nate.com',
  },
  'outlook.com': {
    ko: 'Outlook',
    en: 'Outlook',
    href: 'https://outlook.live.com/mail',
  },
  'hotmail.com': {
    ko: 'Outlook',
    en: 'Outlook',
    href: 'https://outlook.live.com/mail',
  },
}

export interface SignupAccount {
  /** 이미 있던 계정으로 메일만 다시 부른 경우에는 알 수 없다. */
  readonly userId: string | null
  readonly email: string
  /** 메일 확인 직후 바로 들어가려고 이 화면이 떠 있는 동안만 들고 있는다. */
  readonly password: string
  readonly mailSent: boolean
  /** 화면에 보여 준 것과 다르게 정해진 아이디. */
  readonly changedHandle?: string
}

export function SignupWait({
  account,
  destination,
  locale,
  loginHref,
}: {
  readonly account: SignupAccount
  readonly destination: string
  readonly locale: SignupLocale
  readonly loginHref: string
}): ReactNode {
  const router = useRouter()
  const copy = signupCopy(locale).wait
  const [mailSent, setMailSent] = useState(account.mailSent)
  const [entering, setEntering] = useState(false)
  const [note, setNote] = useState<string | null>(
    account.changedHandle === undefined
      ? null
      : copy.handleChanged(account.changedHandle),
  )
  const [resending, setResending] = useState(false)
  const busy = useRef(false)

  const enter = useCallback(
    async (verified: boolean): Promise<void> => {
      if (busy.current) return
      busy.current = true
      setEntering(true)
      setNote(null)
      try {
        const { signIn } = await import('next-auth/react')
        const result = await signIn('credentials', {
          email: account.email,
          password: account.password,
          redirect: false,
        })
        if (result.ok && result.error === undefined) {
          router.replace(destination)
          router.refresh()
          return
        }
        if (verified) {
          router.replace(loginHref)
          return
        }
        setNote(
          result.status === 429
            ? copy.limited
            : account.userId === null
              ? copy.existingNotYet
              : copy.notYet,
        )
      } catch {
        setNote(copy.limited)
      }
      busy.current = false
      setEntering(false)
    },
    [account, copy, destination, loginHref, router],
  )

  // 같은 브라우저의 다른 탭에서 메일 링크를 열면 그 탭이 알려 준다.
  useEffect(() => {
    if (account.userId === null) return

    function onVerified(userId: unknown): void {
      if (userId === account.userId) void enter(true)
    }

    function onStorage(event: StorageEvent): void {
      if (event.key !== VERIFICATION_EVENT_KEY || event.newValue === null)
        return
      try {
        onVerified((JSON.parse(event.newValue) as { userId?: string }).userId)
      } catch (error: unknown) {
        // 다른 버전에서 남은 손상된 로컬 값은 무시한다.
        void error
      }
    }

    const channel =
      typeof BroadcastChannel === 'undefined'
        ? null
        : new BroadcastChannel(VERIFICATION_CHANNEL)
    if (channel !== null) {
      channel.onmessage = (event: MessageEvent<unknown>) => {
        onVerified((event.data as { userId?: string } | null)?.userId)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      channel?.close()
    }
  }, [account.userId, enter])

  async function resend(): Promise<void> {
    setResending(true)
    setNote(null)
    try {
      const response = await fetch('/api/auth/verification/resend', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: account.email }),
      })
      if (response.ok) setMailSent(true)
      setNote(response.ok ? copy.resent : copy.resendFailed)
    } catch {
      setNote(copy.resendFailed)
    } finally {
      setResending(false)
    }
  }

  const mailbox = MAILBOXES[account.email.split('@').at(-1) ?? '']
  const existing = account.userId === null
  const confirm = (
    <Button
      type="button"
      size="lg"
      fullWidth
      variant={mailbox === undefined ? 'primary' : 'secondary'}
      loading={entering}
      className={
        mailbox === undefined ? 'ilog-login-submit' : 'ilog-signup-second'
      }
      onClick={() => void enter(false)}
    >
      {entering ? copy.entering : copy.confirmed}
    </Button>
  )

  return (
    <div
      className="ilog-login-form ilog-signup-form ilog-signup-wait"
      data-testid="signup-sent"
    >
      <header className="ilog-login-form-heading">
        <h1>{mailSent ? copy.title : copy.failedTitle}</h1>
        <p>
          <strong>{account.email}</strong>
          <br />
          {existing
            ? copy.existingBody
            : mailSent
              ? copy.body
              : copy.failedBody}
        </p>
      </header>

      {mailSent ? (
        <div className="ilog-signup-wait-actions">
          {mailbox === undefined ? null : (
            <Button asChild size="lg" fullWidth className="ilog-login-submit">
              <a href={mailbox.href} target="_blank" rel="noopener noreferrer">
                {copy.openMailbox(mailbox[locale])}
              </a>
            </Button>
          )}
          {confirm}
        </div>
      ) : (
        <Button
          type="button"
          size="lg"
          fullWidth
          loading={resending}
          className="ilog-login-submit"
          onClick={() => void resend()}
        >
          {copy.resend}
        </Button>
      )}

      <p
        className="ilog-signup-wait-note"
        role="status"
        aria-live="polite"
        data-note={note ?? undefined}
      >
        {note ?? (mailSent ? copy.spam : '')}
      </p>

      {mailSent ? (
        <p className="ilog-signup-login">
          <button
            type="button"
            disabled={resending}
            onClick={() => void resend()}
          >
            {copy.resend}
          </button>
          {existing ? (
            <Link href={loginHref}>{signupCopy(locale).login}</Link>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
