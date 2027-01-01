// @vitest-environment jsdom

import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'

import { readGoogleReply, startGoogleSignIn } from './google-sign-in'

async function start(next?: string): Promise<URLSearchParams> {
  const href = await startGoogleSignIn('web-client', {
    locale: 'ko',
    ...(next === undefined ? {} : { next }),
  })
  const page = new URL(href)
  expect(page.origin).toBe('https://accounts.google.com')
  return page.searchParams
}

afterEach(() => {
  window.sessionStorage.clear()
})

describe('웹의 Google 로그인', () => {
  it('신원 토큰만 달라고 하고, nonce 는 해시만 보낸다', async () => {
    const asked = await start('/watch/e1')
    expect(asked.get('client_id')).toBe('web-client')
    expect(asked.get('redirect_uri')).toBe(
      `${window.location.origin}/login/google`,
    )
    expect(asked.get('response_type')).toBe('id_token')
    expect(asked.get('scope')).toBe('openid email')

    const reply = readGoogleReply(
      `#id_token=signed&state=${asked.get('state') ?? ''}`,
    )
    expect(reply).toMatchObject({
      status: 'ok',
      identityToken: 'signed',
      next: '/watch/e1',
    })
    if (reply.status !== 'ok') throw new Error('unreachable')
    expect(asked.get('nonce')).toBe(
      createHash('sha256').update(reply.nonce).digest('hex'),
    )
  })

  it('같은 답을 두 번 쓰거나 남이 만든 답을 받지 않는다', async () => {
    const asked = await start()
    const fragment = `#id_token=signed&state=${asked.get('state') ?? ''}`
    expect(readGoogleReply(fragment).status).toBe('ok')
    expect(readGoogleReply(fragment).status).toBe('broken')

    await start()
    expect(readGoogleReply('#id_token=signed&state=other').status).toBe(
      'broken',
    )
    expect(readGoogleReply('#id_token=signed').status).toBe('broken')
  })

  it('계정을 고르지 않고 돌아온 것을 구분한다', async () => {
    const asked = await start()
    expect(
      readGoogleReply(`#error=access_denied&state=${asked.get('state') ?? ''}`)
        .status,
    ).toBe('cancelled')
  })
})
