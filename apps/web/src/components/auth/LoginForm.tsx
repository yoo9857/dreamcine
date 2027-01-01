'use client'

import { LoginSchema, type LoginInput } from '@aidream/core'
import { Button, Input, Stack } from '@aidream/ui'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import React, { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'

import { staticMessageFor } from '@/src/lib/error-messages'
import { messages } from '@/src/lib/messages'
import { safeNextPath as toSafeNextPath } from '@/src/lib/next-path'
import { zodResolver } from '@/src/lib/zod-resolver'

import { useEarlyInput, useFormReady } from './early-input'
import { GoogleButton } from './GoogleButton'

const FORM_ID = 'login-form'

export function LoginForm({
  googleClientId = null,
  locale = 'ko',
  nextPath,
}: {
  /** `null` 이면 이 서버에서 Google 로그인을 켜지 않았다. */
  readonly googleClientId?: string | null
  readonly locale?: 'ko' | 'en'
  readonly nextPath?: string
}): ReactNode {
  const text = messages()
  const copy =
    locale === 'en'
      ? {
          title: 'Sign in',
          subtitle: 'Pick up right where your story left off.',
          email: 'Email or username',
          identifierPlaceholder: 'Email or username',
          password: 'Password',
          passwordPlaceholder: 'Enter your password',
          submitting: 'Signing in…',
          submit: 'Sign in',
          noAccount: 'New to Dreamfixo?',
          toSignup: 'Create an account',
          invalid: 'The email or password you entered is incorrect.',
          limited: 'Too many attempts. Please try again in a few minutes.',
        }
      : {
          title: text.auth.loginTitle,
          subtitle: '다시, 당신의 취향이 이어지는 곳으로.',
          email: '이메일 또는 아이디',
          identifierPlaceholder: '이메일 또는 아이디',
          password: text.auth.password,
          passwordPlaceholder: '비밀번호를 입력하세요',
          submitting: text.auth.loginSubmitting,
          submit: text.auth.loginSubmit,
          noAccount: text.auth.noAccount,
          toSignup: text.auth.toSignup,
          invalid: staticMessageFor('E_AUTH_INVALID_CREDENTIALS'),
          limited: staticMessageFor('E_RATE_LIMITED'),
        }
  const router = useRouter()
  const safeNextPath = toSafeNextPath(nextPath)
  const signupHref = `${locale === 'en' ? '/signup?lang=en' : '/signup'}${
    safeNextPath === undefined
      ? ''
      : `${locale === 'en' ? '&' : '?'}next=${encodeURIComponent(safeNextPath)}`
  }`
  const [failure, setFailure] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: '', password: '' },
  })

  const ready = useFormReady()
  useEarlyInput(FORM_ID, (name, value) => {
    if ((name === 'email' || name === 'password') && typeof value === 'string')
      setValue(name, value)
  })

  async function submit(values: LoginInput): Promise<void> {
    setFailure(null)

    try {
      // 실패 사유를 구분하지 않는다. 서버도 동일 메시지를 쓴다. (07 §11)
      const result = await signIn('credentials', {
        email: values.email,
        password: values.password,
        redirect: false,
      })

      if (!result.ok || result.error !== undefined) {
        setFailure(result.status === 429 ? copy.limited : copy.invalid)
        return
      }

      const next = new URL(window.location.href).searchParams.get('next')
      router.push(toSafeNextPath(next) ?? '/browse')
      router.refresh()
    } catch {
      // 네트워크·인증 서버 장애도 계정 존재 여부를 드러내지 않는 같은 문구로 처리한다.
      setFailure(copy.invalid)
    }
  }

  return (
    <form
      /*
        브라우저 기본 검증을 끈다. `type="email"` 필드에 잘못된 값이 있으면
        Chrome 이 제출 자체를 막고 자기 말풍선을 띄우는데, 그러면 우리
        검증(zod)이 실행되지 않아 `aria-invalid`·`aria-describedby`·화면 문구가
        전부 생기지 않는다. 08_UIUX_SPEC.md §10 이 요구하는 "어디를 고쳐야
        하는지 알 수 있어야 한다" 를 브라우저 말풍선이 대신할 수 없다 —
        스타일도 문구도 우리가 통제하지 못하고 스크린리더 지원도 제각각이다.
      */
      id={FORM_ID}
      noValidate
      onSubmit={(event) => {
        void handleSubmit(submit)(event)
      }}
      className="ilog-login-form"
    >
      <Stack gap={6}>
        <header className="ilog-login-form-heading">
          <span>MEMBER ACCESS</span>
          <h1>{copy.title}</h1>
          <p>{copy.subtitle}</p>
        </header>

        {failure === null ? null : (
          <p
            role="alert"
            data-testid="login-error"
            className="rounded-md border border-danger bg-danger-subtle px-3 py-2 text-sm text-fg"
          >
            {failure}
          </p>
        )}

        {googleClientId === null ? null : (
          <GoogleButton
            clientId={googleClientId}
            locale={locale}
            {...(safeNextPath === undefined ? {} : { next: safeNextPath })}
          />
        )}

        <Stack gap={4}>
          <Input
            label={copy.email}
            type="text"
            size="lg"
            autoComplete="username"
            placeholder={copy.identifierPlaceholder}
            className="ilog-login-input"
            {...(errors.email?.message === undefined
              ? {}
              : { error: errors.email.message })}
            {...register('email')}
          />
          <Input
            label={copy.password}
            type="password"
            size="lg"
            autoComplete="current-password"
            placeholder={copy.passwordPlaceholder}
            className="ilog-login-input"
            {...(errors.password?.message === undefined
              ? {}
              : { error: errors.password.message })}
            {...register('password')}
          />
          <Link
            href={
              locale === 'en' ? '/password/forgot?lang=en' : '/password/forgot'
            }
            className="ilog-login-forgot-link"
          >
            {locale === 'en'
              ? 'Forgot your password?'
              : '비밀번호를 잊으셨나요?'}
          </Link>
        </Stack>

        <Button
          type="submit"
          size="lg"
          disabled={!ready}
          loading={isSubmitting}
          fullWidth
          className="ilog-login-submit"
        >
          {isSubmitting ? copy.submitting : copy.submit}
        </Button>

        <div className="ilog-login-divider">
          <span>{copy.noAccount}</span>
        </div>

        <Link href={signupHref} className="ilog-login-signup-link">
          {copy.toSignup} <span aria-hidden="true">→</span>
        </Link>
      </Stack>
    </form>
  )
}
