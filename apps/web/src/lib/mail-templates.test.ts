import { describe, expect, it } from 'vitest'

import {
  accountDeletionCancelTemplate,
  eventTemplate,
  passwordResetTemplate,
  refundTemplate,
  verificationTemplate,
  welcomeTemplate,
} from './mail-templates'

const HTTPS_URL = 'https://dreamfixo.com/action?token=secure-token'

describe('transactional mail templates', () => {
  it.each([
    accountDeletionCancelTemplate({
      href: HTTPS_URL,
      locale: 'ko',
      purgeDate: '2026년 9월 27일',
    }),
    verificationTemplate({ href: HTTPS_URL, locale: 'ko' }),
    passwordResetTemplate({ href: HTTPS_URL, locale: 'ko' }),
    welcomeTemplate({
      handle: 'creator',
      href: 'https://dreamfixo.com/browse',
      locale: 'ko',
    }),
    refundTemplate({
      amount: '₩12,000',
      locale: 'ko',
      processedAt: '2026-08-27 15:30 KST',
      reference: 'RF-20260827-001',
      status: 'completed',
    }),
    eventTemplate({
      href: 'https://dreamfixo.com/events/premiere',
      locale: 'ko',
      startsAt: '2026-09-01 20:00 KST',
      summary: '새로운 이야기를 가장 먼저 만나보세요.',
      title: '드림픽소 프리미어 위크',
      unsubscribeHref: 'https://dreamfixo.com/account/notifications',
    }),
  ])('renders a complete UTF-8 email document', (mail) => {
    expect(mail.subject).toContain('[드림픽소]')
    expect(mail.subject).not.toContain('???')
    expect(mail.text).not.toContain('???')
    expect(mail.html).toContain('<meta charset="utf-8">')
    expect(mail.html).toContain('role="presentation"')
    expect(mail.html).toContain('>DREAMFIXO</div>')
    expect(mail.html).toContain('dreamfixo365@gmail.com')
    expect(mail.html).toContain('dreamfixo.com')
    expect(mail.html).not.toContain('???')
  })

  it('preserves secure action links in HTML and plain text', () => {
    const mail = verificationTemplate({ href: HTTPS_URL, locale: 'ko' })

    expect(mail.text).toContain(HTTPS_URL)
    expect(mail.html).toContain(HTTPS_URL.replace('&', '&amp;'))
    expect(mail.html).toContain('이메일 인증하기')
  })

  it('shows a film still only where it suits the message', () => {
    const still = 'https://dreamfixo.com/brand/mail/'
    expect(
      verificationTemplate({ href: HTTPS_URL, locale: 'ko' }).html,
    ).toContain(`${still}door.jpg`)
    expect(
      welcomeTemplate({
        handle: 'creator',
        href: 'https://dreamfixo.com/browse',
      }).html,
    ).toContain(`${still}silk.jpg`)
    for (const mail of [
      passwordResetTemplate({ href: HTTPS_URL }),
      accountDeletionCancelTemplate({
        href: HTTPS_URL,
        purgeDate: '2026년 9월 27일',
      }),
      refundTemplate({
        amount: '₩12,000',
        processedAt: '-',
        reference: '-',
        status: 'requested',
      }),
    ]) {
      expect(mail.html).not.toContain('<img')
    }
  })

  it('keeps the deletion date and refund amount visible', () => {
    expect(
      accountDeletionCancelTemplate({
        href: HTTPS_URL,
        purgeDate: '2026년 9월 27일',
      }).html,
    ).toContain('2026년 9월 27일')
    expect(
      refundTemplate({
        amount: '₩12,000',
        processedAt: '-',
        reference: 'RF-1',
        status: 'completed',
      }).html,
    ).toContain('₩12,000')
  })

  it('escapes event content supplied by an operator', () => {
    const mail = eventTemplate({
      href: 'https://dreamfixo.com/events/1',
      summary: '<script>alert("unsafe")</script>',
      title: '<b>Premiere</b>',
      unsubscribeHref: 'https://dreamfixo.com/account/notifications',
    })

    expect(mail.html).not.toContain('<script>')
    expect(mail.html).not.toContain('<b>Premiere</b>')
    expect(mail.html).toContain('&lt;script&gt;')
    expect(mail.html).toContain('이벤트 메일 수신 해제')
  })

  it('uses the configured brand domain in the footer', () => {
    const mail = welcomeTemplate({
      brandDomain: 'ilog.com',
      handle: 'creator',
      href: 'https://ilog.com/browse',
    })

    // 지메일은 맨 글자 주소를 파란 링크로 바꾼다. 우리 색을 입힌 링크로 직접 적는다.
    expect(mail.html).toMatch(
      /DREAMFIXO · <a href="https:\/\/ilog\.com" style="color:#d6d6ce/u,
    )
    expect(mail.html).not.toContain('dreamfixo.com')
  })
})
