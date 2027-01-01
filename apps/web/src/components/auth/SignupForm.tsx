'use client'

import {
  HANDLE_MAX_LEN,
  SignupSchema,
  SocialProfileSchema,
  suggestHandle,
} from '@aidream/core'
import { Button, Checkbox, Input } from '@aidream/ui'
import Link from 'next/link'
import React, { useState, type ReactNode } from 'react'
import {
  Controller,
  useForm,
  type FieldErrors,
  type Resolver,
} from 'react-hook-form'

import { readApiError, staticMessageFor } from '@/src/lib/error-messages'
import { safeNextPath } from '@/src/lib/next-path'

import { useEarlyInput, useFormReady } from './early-input'
import { GoogleButton } from './GoogleButton'
import { signupCopy, type SignupCopy, type SignupLocale } from './signup-copy'
import { SignupWait, type SignupAccount } from './SignupWait'
import { requestFreeHandle, useFreeHandle } from './use-free-handle'

interface SignupValues {
  email: string
  password: string
  displayName: string
  /** 화면에서는 숫자 8자리, 검증을 지나면 `YYYY-MM-DD`. */
  birthDate: string
  /** `null` 이면 이름에서 만든 아이디를 쓴다. */
  handle: string | null
  acceptTerms: boolean
  marketingConsent: boolean
}

/** Google 이 신원을 확인해 준 사람. 이메일과 비밀번호는 묻지 않는다. */
export interface GoogleSignup {
  readonly email: string
  readonly identityToken: string
  readonly nonce: string
}

interface CreatedAccount {
  readonly id?: string
  readonly verificationEmailSent?: boolean
}
type ApiProblem = NonNullable<ReturnType<typeof readApiError>>

const FORM_ID = 'signup-form'

const FIELDS = [
  'email',
  'password',
  'displayName',
  'birthDate',
  'handle',
  'acceptTerms',
] as const
type Field = (typeof FIELDS)[number]

function isField(value: unknown): value is Field {
  return FIELDS.includes(value as Field)
}

function birthDigits(typed: string): string {
  return typed.replace(/\D/gu, '').slice(0, 8)
}

function isoDate(digits: string): string {
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`
}

/** 서버와 같은 스키마로 검사하고, 문구만 화면 언어로 바꾼다. */
function signupResolver(
  copy: SignupCopy,
  google: boolean,
): Resolver<SignupValues> {
  return (values) => {
    const schema = google ? SocialProfileSchema : SignupSchema
    const parsed = schema.safeParse({
      ...values,
      birthDate: isoDate(values.birthDate),
      handle: values.handle ?? 'from_name',
    })
    if (parsed.success) {
      return {
        values: {
          ...values,
          ...parsed.data,
          handle: values.handle === null ? null : parsed.data.handle,
        },
        errors: {},
      }
    }
    const errors: FieldErrors<SignupValues> = {}
    for (const issue of parsed.error.issues) {
      const field = issue.path[0]
      if (isField(field)) {
        errors[field] = { type: issue.code, message: copy.errors[field] }
      }
    }
    return { values: {}, errors }
  }
}

function birthDateNote(digits: string, locale: SignupLocale): string | null {
  if (digits.length !== 8) return null
  if (!SignupSchema.shape.birthDate.safeParse(isoDate(digits)).success)
    return null
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'ko-KR', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate(digits)}T00:00:00.000Z`))
}

function errorProp(message: string | undefined): { error?: string } {
  return message === undefined ? {} : { error: message }
}

export function SignupForm({
  google,
  googleClientId = null,
  initialEmail = '',
  locale = 'ko',
  market = 'kr',
  nextPath,
}: {
  /** Google 에서 돌아온 사람의 남은 가입. */
  readonly google?: GoogleSignup
  /** `null` 이면 이 서버에서 Google 로그인을 켜지 않았다. */
  readonly googleClientId?: string | null
  readonly initialEmail?: string
  readonly locale?: SignupLocale
  readonly market?: 'kr' | 'us'
  readonly nextPath?: string
}): ReactNode {
  const copy = signupCopy(locale)
  const destination = safeNextPath(nextPath) ?? '/browse'
  const loginQuery = new URLSearchParams({
    ...(locale === 'en' ? { lang: 'en' } : {}),
    ...(destination === '/browse' ? {} : { next: destination }),
  }).toString()
  const loginHref = loginQuery === '' ? '/login' : `/login?${loginQuery}`

  const [account, setAccount] = useState<SignupAccount | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [emailTaken, setEmailTaken] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [entering, setEntering] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    getValues,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: signupResolver(copy, google !== undefined),
    defaultValues: {
      email: initialEmail,
      password: '',
      displayName: '',
      birthDate: '',
      handle: null,
      acceptTerms: false,
      marketingConsent: false,
    },
  })

  const ready = useFormReady()
  useEarlyInput(FORM_ID, (name, value) => {
    if (name === 'acceptTerms' || name === 'marketingConsent') {
      setValue(name, value === true)
    } else if (
      typeof value === 'string' &&
      (name === 'email' || name === 'password' || name === 'displayName')
    ) {
      setValue(name, value)
    } else if (typeof value === 'string' && name === 'birthDate') {
      setValue(name, birthDigits(value))
    }
  })

  const [displayName, typedHandle, birthDate] = watch([
    'displayName',
    'handle',
    'birthDate',
  ])
  const suggested = suggestHandle(displayName)
  const free = useFreeHandle(
    typedHandle ?? (displayName.trim() === '' ? null : suggested),
  )
  const shownHandle = free?.handle ?? suggested
  const typedHandleTaken =
    typedHandle !== null &&
    free?.available === false &&
    SignupSchema.shape.handle.safeParse(typedHandle).success

  function editHandle(): void {
    setValue('handle', getValues('handle') ?? shownHandle)
    // 입력 칸은 다음 렌더에 생긴다.
    window.setTimeout(() => {
      setFocus('handle')
    })
  }

  async function createAccount(
    values: SignupValues,
    handle: string,
  ): Promise<{ created: CreatedAccount | null; problem: ApiProblem | null }> {
    const { displayName, birthDate, acceptTerms, marketingConsent } = values
    const [path, sent] =
      google === undefined
        ? ['/api/auth/signup', { ...values, handle, lang: locale, market }]
        : [
            '/api/auth/google',
            {
              identityToken: google.identityToken,
              nonce: google.nonce,
              profile: {
                handle,
                displayName,
                birthDate,
                acceptTerms,
                marketingConsent,
              },
            },
          ]
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sent),
    }).catch(() => null)
    const body: unknown = await response?.json().catch(() => null)
    return response?.ok === true
      ? { created: body as CreatedAccount, problem: null }
      : { created: null, problem: readApiError(body) }
  }

  async function submit(values: SignupValues): Promise<void> {
    setFailure(null)
    setEmailTaken(false)
    let handle =
      values.handle ??
      (await requestFreeHandle(shownHandle))?.handle ??
      shownHandle
    let result = await createAccount(values, handle)
    if (
      values.handle === null &&
      result.problem?.code === 'E_USER_HANDLE_TAKEN'
    ) {
      // 같은 이름이 같은 순간에 가입했다. 사람이 고른 아이디가 아니므로 고치라고
      // 하지 않고, 다시 겹치지 않을 긴 숫자를 붙여 이어서 가입한다.
      const digits = String(1000 + Math.floor(Math.random() * 9000))
      const retry = suggested.slice(0, HANDLE_MAX_LEN - digits.length) + digits
      handle = (await requestFreeHandle(retry))?.handle ?? retry
      result = await createAccount(values, handle)
    }

    const { created, problem } = result
    if (created !== null && google !== undefined) {
      // 서버가 준 세션으로 처음부터 그리게 한다.
      setEntering(true)
      window.location.replace(destination)
      return
    }
    if (created !== null) {
      setAccount({
        userId: created.id ?? '',
        email: values.email,
        password: values.password,
        mailSent: created.verificationEmailSent === true,
        ...(handle === (values.handle ?? shownHandle)
          ? {}
          : { changedHandle: handle }),
      })
      return
    }

    if (problem?.code === 'E_USER_EMAIL_TAKEN' && google === undefined) {
      setEmailTaken(true)
      setError('email', { type: 'server', message: copy.errors.emailTaken })
      setFocus('email')
      return
    }
    if (problem?.code === 'E_USER_HANDLE_TAKEN') {
      if (values.handle === null) setValue('handle', handle)
      setError('handle', { type: 'server', message: copy.errors.handleTaken })
      window.setTimeout(() => {
        setFocus('handle')
      })
      return
    }
    // 서버가 필드를 지목하면 그 입력 아래에 붙인다. 그래야 어디를 고칠지 안다.
    const fields = Object.keys(problem?.fields ?? {}).filter(isField)
    for (const field of fields) {
      setError(field, { type: 'server', message: copy.errors[field] })
    }
    if (fields.length === 0) {
      setFailure(problem?.message ?? staticMessageFor('E_INTERNAL'))
    }
  }

  async function resendToExisting(): Promise<void> {
    const { email, password } = getValues()
    const response = await fetch('/api/auth/verification/resend', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
    }).catch(() => null)
    if (response?.ok !== true) {
      setFailure(copy.wait.resendFailed)
      return
    }
    setAccount({ userId: null, email, password, mailSent: true })
  }

  if (account !== null) {
    return (
      <SignupWait
        account={account}
        destination={destination}
        locale={locale}
        loginHref={loginHref}
      />
    )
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
      className="ilog-login-form ilog-signup-form"
    >
      <header className="ilog-login-form-heading">
        <h1>{google === undefined ? copy.title : copy.googleTitle}</h1>
        <p>
          {google === undefined
            ? copy.subtitle
            : copy.googleSubtitle(google.email)}
        </p>
      </header>

      {google !== undefined || googleClientId === null ? null : (
        <GoogleButton
          clientId={googleClientId}
          locale={locale}
          next={destination}
        />
      )}

      <div className="ilog-signup-fields">
        {google === undefined ? (
          <>
            <div className="ilog-signup-field">
              <Input
                label={copy.email}
                type="email"
                size="lg"
                autoComplete="email"
                placeholder="name@domain.com"
                className="ilog-login-input"
                {...errorProp(errors.email?.message)}
                {...register('email', {
                  onChange: () => {
                    setEmailTaken(false)
                  },
                })}
              />
              {emailTaken && errors.email !== undefined ? (
                <p className="ilog-signup-taken">
                  <Link href={loginHref}>{copy.login}</Link>
                  <button type="button" onClick={() => void resendToExisting()}>
                    {copy.resend}
                  </button>
                </p>
              ) : null}
            </div>

            <div className="ilog-signup-field">
              <Input
                label={copy.password}
                type={showPassword ? 'text' : 'password'}
                size="lg"
                autoComplete="new-password"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={copy.passwordPlaceholder}
                className="ilog-login-input"
                {...errorProp(errors.password?.message)}
                {...register('password')}
              />
              <button
                type="button"
                className="ilog-signup-aside"
                aria-pressed={showPassword}
                aria-label={`${copy.password} ${copy.showPassword}`}
                onClick={() => {
                  setShowPassword((shown) => !shown)
                }}
              >
                {showPassword ? copy.hidePassword : copy.showPassword}
              </button>
            </div>
          </>
        ) : null}

        <div className="ilog-signup-field">
          <Input
            label={copy.displayName}
            size="lg"
            autoComplete="nickname"
            maxLength={40}
            placeholder={copy.displayNamePlaceholder}
            className="ilog-login-input"
            {...errorProp(errors.displayName?.message)}
            {...register('displayName')}
          />
          {typedHandle === null && errors.displayName === undefined ? (
            <p className="ilog-signup-handle" data-testid="signup-handle">
              {shownHandle === '' ? (
                copy.handleEmpty
              ) : (
                <>
                  {copy.handle} <b>@{shownHandle}</b>
                  <button type="button" onClick={editHandle}>
                    {copy.handleEdit}
                  </button>
                </>
              )}
            </p>
          ) : null}
        </div>

        {typedHandle === null ? null : (
          <div className="ilog-signup-field">
            <Input
              label={copy.handle}
              hint={copy.handleHint}
              size="lg"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={20}
              className="ilog-login-input"
              {...errorProp(
                errors.handle?.message ??
                  (typedHandleTaken ? copy.errors.handleTaken : undefined),
              )}
              {...register('handle')}
            />
          </div>
        )}

        <div className="ilog-signup-field">
          <Controller
            control={control}
            name="birthDate"
            render={({ field }) => (
              <Input
                {...field}
                label={copy.birthDate}
                size="lg"
                inputMode="numeric"
                autoComplete="bday"
                placeholder={copy.birthDatePlaceholder}
                className="ilog-login-input"
                {...errorProp(errors.birthDate?.message)}
                onChange={(event) => {
                  field.onChange(birthDigits(event.target.value))
                }}
              />
            )}
          />
          <span className="ilog-signup-aside" aria-live="polite">
            {birthDateNote(birthDate, locale) ?? copy.birthDateNote}
          </span>
        </div>
      </div>

      <div className="ilog-signup-consents">
        <Controller
          control={control}
          name="acceptTerms"
          render={({ field }) => (
            <Checkbox
              label={
                locale === 'en' ? (
                  <>
                    I agree to the{' '}
                    <Link href="/terms" target="_blank">
                      Terms of Use
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy" target="_blank">
                      Privacy Policy
                    </Link>{' '}
                    (required)
                  </>
                ) : (
                  <>
                    <Link href="/terms" target="_blank">
                      이용약관
                    </Link>
                    과{' '}
                    <Link href="/privacy" target="_blank">
                      개인정보 처리방침
                    </Link>
                    에 동의해요 (필수)
                  </>
                )
              }
              name={field.name}
              checked={field.value}
              onCheckedChange={field.onChange}
              {...errorProp(errors.acceptTerms?.message)}
            />
          )}
        />
        <Controller
          control={control}
          name="marketingConsent"
          render={({ field }) => (
            <Checkbox
              label={copy.marketing}
              hint={copy.marketingHint}
              name={field.name}
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </div>

      {failure === null ? null : (
        <p
          role="alert"
          data-testid="signup-error"
          className="ilog-signup-failure"
        >
          {failure}
        </p>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={!ready}
        loading={isSubmitting || entering}
        fullWidth
        className="ilog-login-submit"
      >
        {isSubmitting ? copy.submitting : copy.submit}
      </Button>

      <p className="ilog-signup-login">
        {copy.hasAccount} <Link href={loginHref}>{copy.login}</Link>
      </p>
    </form>
  )
}
