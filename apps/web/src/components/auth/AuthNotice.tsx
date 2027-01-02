import React, { type ReactNode } from 'react'

/** 로그인 계열 화면의 결과 안내. 입력 화면과 같은 제목 자리·크기를 쓴다. */
export function AuthNotice({
  title,
  description,
  testId,
  alert = false,
  children,
}: {
  readonly title: string
  readonly description?: string
  readonly testId?: string
  readonly alert?: boolean
  readonly children?: ReactNode
}): ReactNode {
  return (
    <div
      className="ilog-login-form ilog-auth-notice"
      {...(testId === undefined ? {} : { 'data-testid': testId })}
    >
      <header
        className="ilog-login-form-heading"
        role={alert ? 'alert' : 'status'}
      >
        <h1>{title}</h1>
        {description === undefined ? null : <p>{description}</p>}
      </header>
      {children}
    </div>
  )
}
