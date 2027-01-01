import { CONTACT_EMAIL, CONTACT_MAILTO } from '@/src/content/contact'

export type MailLocale = 'ko' | 'en'

export interface RenderedMail {
  readonly subject: string
  readonly text: string
  readonly html: string
}

export interface VerificationTemplateInput {
  readonly brandDomain?: string
  readonly href: string
  readonly locale: MailLocale
}

export interface PasswordResetTemplateInput {
  readonly brandDomain?: string
  readonly href: string
  readonly locale?: MailLocale
}

export interface AccountDeletionCancelTemplateInput {
  readonly brandDomain?: string
  readonly href: string
  readonly locale?: MailLocale
  readonly purgeDate: string
}

export interface WelcomeTemplateInput {
  readonly brandDomain?: string
  readonly handle: string
  readonly href: string
  readonly locale?: MailLocale
}

export interface RefundTemplateInput {
  readonly brandDomain?: string
  readonly amount: string
  readonly locale?: MailLocale
  readonly processedAt: string
  readonly reference: string
  readonly status: 'requested' | 'completed'
}

export interface EventTemplateInput {
  readonly brandDomain?: string
  readonly href: string
  readonly locale?: MailLocale
  readonly startsAt?: string
  readonly summary: string
  readonly title: string
  readonly unsubscribeHref: string
}

interface DetailRow {
  readonly label: string
  readonly value: string
}

interface MailFrameInput {
  readonly brandDomain: string
  readonly action?: {
    readonly href: string
    readonly label: string
  }
  readonly details?: readonly DetailRow[]
  readonly footerLink?: {
    readonly href: string
    readonly label: string
  }
  /** 문장마다 줄을 바꾸려면 `\n` 을 넣는다. */
  readonly intro: string
  readonly locale: MailLocale
  /** 버튼 아래 작은 글. 한 줄에 한 문장씩 둔다. */
  readonly notes: readonly string[]
  /** 그림이 어울리는 메일에만 넣는다. 보안·환불 메일에는 넣지 않는다. */
  readonly still?: 'door' | 'dragon' | 'silk'
  readonly title: string
}

const FONT_STACK =
  "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',Arial,sans-serif"
const WORDMARK_STACK = 'Arial,Helvetica,sans-serif'

const COLOR = {
  ground: '#071419',
  ink: '#f7f5eb',
  body: '#d6d6ce',
  small: '#a8b2b7',
  line: '#22323a',
  action: '#d91030',
} as const

/**
 * 기본값은 가장 좁은 휴대폰에 맞춘다. `<style>` 을 지우는 메일 앱에서도 넘치지 않고,
 * 지우지 않는 앱에서는 워드마크가 본문 폭까지 커진다.
 *
 * 폭 조건은 메일 칸이 아니라 브라우저 창 기준이다. 지메일 웹은 메뉴가 약 415px 를
 * 차지하므로, 110px 워드마크(약 600px)는 창이 1100px 이상일 때만 쓴다.
 *
 * 지메일은 음수 margin 과 음수 text-indent 를 모두 지운다(2026-12-31 실제 발송으로 확인).
 * 그래서 이름은 본문보다 조금 넓은 별도 표의 가운데에 놓아 양 끝을 맞춘다.
 */
const HEAD_STYLE = [
  ':root{color-scheme:light dark;supported-color-schemes:light dark}',
  // 휴대폰: 이름을 화면 가운데에 두면 양 끝이 본문 폭과 맞는다
  '@media (max-width:440px){.wmc{padding:0!important;text-align:center!important}}',
  '@media (min-width:320px){.wm{font-size:50px!important;line-height:44px!important}}',
  '@media (min-width:360px){.wm{font-size:57px!important;line-height:50px!important}}',
  '@media (min-width:375px){.wm{font-size:60px!important;line-height:52px!important}}',
  '@media (min-width:390px){.wm{font-size:63px!important;line-height:54px!important}}',
  '@media (min-width:402px){.wm{font-size:65px!important;line-height:56px!important}}',
  '@media (min-width:412px){.wm{font-size:67px!important;line-height:58px!important}}',
  '@media (min-width:430px){.wm{font-size:70px!important;line-height:60px!important}}',
  '@media (min-width:900px){.wm{font-size:80px!important;line-height:68px!important}}',
  '@media (min-width:1100px){.wmt{max-width:640px!important}.wmc{text-align:center!important}.wm{font-size:110px!important;line-height:92px!important}}',
  '@media (min-width:640px){.outer{padding:56px 20px!important}.pad,.wmc{padding-left:0!important;padding-right:0!important}.title{font-size:34px!important;line-height:44px!important}.intro{font-size:18px!important;line-height:30px!important}.button{width:auto!important}}',
].join('')

/** 받은편지함 목록의 미리보기에 본문이 이어 붙지 않게 채우는 보이지 않는 글자. */
const PREHEADER_FILL = '&#847;&zwnj;&nbsp;'.repeat(150)

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function originOf(href: string | undefined): string | undefined {
  if (href === undefined || !URL.canParse(href)) return undefined
  return new URL(href).origin
}

function actionButton(label: string, href: string): string {
  return `<table role="presentation" class="button" width="100%" cellspacing="0" cellpadding="0" style="margin:28px 0 0">
              <tr><td align="center" bgcolor="${COLOR.action}" style="border-radius:28px;background:${COLOR.action};mso-padding-alt:16px 36px">
                <a href="${escapeHtml(href)}" style="display:block;padding:16px 36px;color:#ffffff;font-family:${FONT_STACK};font-size:17px;font-weight:700;line-height:24px;text-decoration:none">${escapeHtml(label)}</a>
              </td></tr>
            </table>`
}

function detailTable(rows: readonly DetailRow[]): string {
  if (rows.length === 0) return ''
  const body = rows
    .map(
      ({ label, value }) => `<tr>
                <td valign="top" style="padding:5px 24px 5px 0;color:${COLOR.small};font-family:${FONT_STACK};font-size:15px;line-height:24px;white-space:nowrap">${escapeHtml(label)}</td>
                <td valign="top" style="padding:5px 0;color:${COLOR.ink};font-family:${FONT_STACK};font-size:15px;font-weight:700;line-height:24px">${escapeHtml(value)}</td>
              </tr>`,
    )
    .join('')
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0 0">${body}</table>`
}

function stillImage(input: MailFrameInput): string {
  const origin = originOf(input.action?.href)
  if (input.still === undefined || origin === undefined) return ''
  return `<tr><td bgcolor="${COLOR.ground}" style="padding:36px 0 0"><img src="${escapeHtml(`${origin}/brand/mail/${input.still}.jpg`)}" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>`
}

function mailFrame(input: MailFrameInput): string {
  const english = input.locale === 'en'
  const copyrightYear = String(new Date().getUTCFullYear())
  const link = `color:${COLOR.body};text-decoration:underline`
  const notes =
    input.notes.length === 0
      ? ''
      : `<p style="margin:22px 0 0;color:${COLOR.small};font-family:${FONT_STACK};font-size:15px;line-height:25px;word-break:keep-all">${input.notes.map(escapeHtml).join('<br>')}</p>`
  const fallback =
    input.action === undefined
      ? ''
      : `<p style="margin:0 0 20px">${
          english
            ? 'If the button does not work, open this link:'
            : '버튼이 작동하지 않으면 아래 링크를 열어 주세요.'
        }<br><a href="${escapeHtml(input.action.href)}" style="${link};word-break:break-all">${escapeHtml(input.action.href)}</a></p>`
  const still = stillImage(input)
  const footerLink =
    input.footerLink === undefined
      ? ''
      : `<a href="${escapeHtml(input.footerLink.href)}" style="${link}">${escapeHtml(input.footerLink.label)}</a><br>`

  return `<!doctype html>
<html lang="${input.locale}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
    <title>${escapeHtml(input.title)}</title>
    <style>${HEAD_STYLE}</style>
    <!--[if mso]><style>.wm{font-size:98px!important;line-height:86px!important}.title{font-size:34px!important;line-height:44px!important}.button{width:auto!important}</style><![endif]-->
  </head>
  <body style="margin:0;padding:0;background:${COLOR.ground};color:${COLOR.ink};font-family:${FONT_STACK};-webkit-text-size-adjust:100%">
    <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(input.intro.replaceAll('\n', ' '))}${PREHEADER_FILL}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="${COLOR.ground}" style="width:100%;background:${COLOR.ground}">
      <tr><td align="center" class="outer" style="padding:28px 0 40px">
        <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
        <table role="presentation" class="wmt" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px">
          <tr><td class="wmc" style="padding:0 24px;text-align:left">
            <div class="wm" style="padding:0 0.087em 0 0;color:${COLOR.ink};font-family:${WORDMARK_STACK};font-size:48px;font-weight:700;letter-spacing:-0.055em;line-height:42px;white-space:nowrap">DREAMFIXO</div>
          </td></tr>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;table-layout:fixed;text-align:left">
          <tr><td class="pad" style="padding:0 24px">
            <h1 class="title" style="margin:36px 0 0;color:${COLOR.ink};font-family:${FONT_STACK};font-size:26px;font-weight:700;letter-spacing:-0.035em;line-height:36px;word-break:keep-all">${escapeHtml(input.title)}</h1>
            <p class="intro" style="margin:12px 0 0;color:${COLOR.body};font-family:${FONT_STACK};font-size:17px;line-height:28px;word-break:keep-all;text-wrap:pretty">${escapeHtml(input.intro).replaceAll('\n', '<br>')}</p>
            ${detailTable(input.details ?? [])}
            ${input.action === undefined ? '' : actionButton(input.action.label, input.action.href)}
            ${notes}
          </td></tr>
          ${still}
          <tr><td class="pad" style="padding:${still === '' ? '36' : '28'}px 24px 0">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="${still === '' ? `border-top:1px solid ${COLOR.line};padding:24px 0 0` : 'padding:0'};color:${COLOR.small};font-family:${FONT_STACK};font-size:14px;line-height:23px;word-break:keep-all">
              ${fallback}
              ${footerLink}${english ? 'Replies to this address are not read. Contact' : '발신 전용 메일입니다. 문의'} <a href="${CONTACT_MAILTO}" style="${link}">${CONTACT_EMAIL}</a><br>
              © ${copyrightYear} DREAMFIXO · <a href="https://${escapeHtml(input.brandDomain)}" style="${link}">${escapeHtml(input.brandDomain)}</a>
            </td></tr></table>
          </td></tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td></tr>
    </table>
  </body>
</html>`
}

export function verificationTemplate(
  input: VerificationTemplateInput,
): RenderedMail {
  const english = input.locale === 'en'
  const title = english ? 'Verify your email' : '이메일 주소를 인증해 주세요'
  const intro = english
    ? 'This completes your Dreamfixo sign-up.'
    : '인증하면 드림픽소 가입이 완료됩니다.'
  const notes = english
    ? [
        'The link works once, within 24 hours.',
        'If you did not sign up, please ignore this email.',
      ]
    : [
        '링크는 24시간 동안 한 번만 사용할 수 있습니다.',
        '직접 가입하지 않았다면 이 메일을 무시해 주세요.',
      ]
  return {
    subject: english
      ? '[Dreamfixo] Verify your email'
      : '[드림픽소] 이메일 주소를 인증해 주세요',
    text: [title, '', intro, input.href, '', ...notes].join('\n'),
    html: mailFrame({
      brandDomain: input.brandDomain ?? 'dreamfixo.com',
      action: {
        href: input.href,
        label: english ? 'Verify email' : '이메일 인증하기',
      },
      intro,
      locale: input.locale,
      notes,
      still: 'door',
      title,
    }),
  }
}

export function passwordResetTemplate(
  input: PasswordResetTemplateInput,
): RenderedMail {
  const locale = input.locale ?? 'ko'
  const english = locale === 'en'
  const title = english
    ? 'Create a new password'
    : '새 비밀번호를 설정해 주세요'
  const intro = english
    ? 'Use the button to change your Dreamfixo password.'
    : '버튼을 눌러 비밀번호를 바꿔 주세요.'
  const notes = english
    ? [
        'The link works once, within 1 hour.',
        'If you did not ask for this, ignore this email. Your password stays the same.',
      ]
    : [
        '링크는 1시간 동안 한 번만 사용할 수 있습니다.',
        '직접 요청하지 않았다면 이 메일을 무시해 주세요. 비밀번호는 바뀌지 않습니다.',
      ]
  return {
    subject: english
      ? '[Dreamfixo] Reset your password'
      : '[드림픽소] 비밀번호를 재설정해 주세요',
    text: [title, '', intro, input.href, '', ...notes].join('\n'),
    html: mailFrame({
      brandDomain: input.brandDomain ?? 'dreamfixo.com',
      action: {
        href: input.href,
        label: english ? 'Reset password' : '비밀번호 재설정하기',
      },
      intro,
      locale,
      notes,
      title,
    }),
  }
}

export function accountDeletionCancelTemplate(
  input: AccountDeletionCancelTemplateInput,
): RenderedMail {
  const locale = input.locale ?? 'ko'
  const english = locale === 'en'
  const title = english
    ? 'Your account deletion is scheduled'
    : '회원탈퇴가 예약되었습니다'
  const intro = english
    ? 'Your profile and works are now private.\nYou can restore the account before it is deleted.'
    : '프로필과 작품은 지금 비공개입니다.\n영구 삭제 전까지 복구할 수 있습니다.'
  const notes = english
    ? [
        'The recovery link works once.',
        'If you want your account deleted, there is nothing more to do.',
      ]
    : [
        '복구 링크는 한 번만 사용할 수 있습니다.',
        '탈퇴를 원하신다면 따로 하실 일은 없습니다.',
      ]
  return {
    subject: english
      ? '[Dreamfixo] Account deletion scheduled'
      : '[드림픽소] 회원탈퇴 예약 및 복구 안내',
    text: [
      title,
      '',
      intro,
      input.href,
      '',
      `${english ? 'Permanent deletion' : '영구 삭제 예정'}: ${input.purgeDate}`,
      ...notes,
    ].join('\n'),
    html: mailFrame({
      brandDomain: input.brandDomain ?? 'dreamfixo.com',
      action: {
        href: input.href,
        label: english ? 'Restore my account' : '계정 복구하기',
      },
      details: [
        {
          label: english ? 'Permanent deletion' : '영구 삭제 예정',
          value: input.purgeDate,
        },
      ],
      intro,
      locale,
      notes,
      title,
    }),
  }
}

export function welcomeTemplate(input: WelcomeTemplateInput): RenderedMail {
  const locale = input.locale ?? 'ko'
  const english = locale === 'en'
  const title = english ? 'Welcome to Dreamfixo' : '가입을 환영합니다'
  const intro = english
    ? `Your account @${input.handle} is ready.\nYou can start watching now.`
    : `@${input.handle} 계정이 준비되었습니다.\n이제 작품을 감상할 수 있습니다.`
  const notes = english
    ? ['You can change your profile and alerts in Account settings.']
    : ['프로필과 알림은 계정 설정에서 바꿀 수 있습니다.']
  return {
    subject: english
      ? '[Dreamfixo] Your account is ready'
      : '[드림픽소] 가입을 환영합니다',
    text: [title, '', intro, '', input.href, '', ...notes].join('\n'),
    html: mailFrame({
      brandDomain: input.brandDomain ?? 'dreamfixo.com',
      action: {
        href: input.href,
        label: english ? 'Explore Dreamfixo' : '드림픽소 둘러보기',
      },
      intro,
      locale,
      notes,
      still: 'silk',
      title,
    }),
  }
}

export function refundTemplate(input: RefundTemplateInput): RenderedMail {
  const locale = input.locale ?? 'ko'
  const english = locale === 'en'
  const completed = input.status === 'completed'
  const title = completed
    ? english
      ? 'Your refund is complete'
      : '환불이 완료되었습니다'
    : english
      ? 'We received your refund request'
      : '환불 요청을 접수했습니다'
  const intro = completed
    ? english
      ? 'The refund has been returned to your original payment method.'
      : '결제하신 수단으로 환불했습니다.'
    : english
      ? 'We are reviewing your request and will notify you when processing is complete.'
      : '확인이 끝나면 다시 알려 드리겠습니다.'
  const notice = english
    ? 'The time until the amount appears may vary depending on your card issuer or payment provider.'
    : '환불 금액이 표시되는 시점은 카드사나 결제 수단에 따라 다를 수 있습니다.'
  return {
    subject: english ? `[Dreamfixo] ${title}` : `[드림픽소] ${title}`,
    text: [
      title,
      '',
      intro,
      '',
      `${english ? 'Reference' : '환불 번호'}: ${input.reference}`,
      `${english ? 'Amount' : '환불 금액'}: ${input.amount}`,
      `${english ? 'Processed at' : '처리 일시'}: ${input.processedAt}`,
      '',
      notice,
    ].join('\n'),
    html: mailFrame({
      brandDomain: input.brandDomain ?? 'dreamfixo.com',
      details: [
        {
          label: english ? 'Reference' : '환불 번호',
          value: input.reference,
        },
        { label: english ? 'Amount' : '환불 금액', value: input.amount },
        {
          label: english ? 'Processed at' : '처리 일시',
          value: input.processedAt,
        },
      ],
      intro,
      locale,
      notes: [notice],
      title,
    }),
  }
}

export function eventTemplate(input: EventTemplateInput): RenderedMail {
  const locale = input.locale ?? 'ko'
  const english = locale === 'en'
  const intro = input.summary
  const notice = english
    ? 'This announcement was sent because you opted in to Dreamfixo event updates.'
    : '드림픽소 이벤트 정보 수신에 동의한 회원에게 발송된 안내입니다.'
  const details =
    input.startsAt === undefined
      ? []
      : [
          {
            label: english ? 'Starts at' : '이벤트 시작',
            value: input.startsAt,
          },
        ]
  return {
    subject: `[${english ? 'Dreamfixo' : '드림픽소'}] ${input.title}`,
    text: [
      input.title,
      '',
      intro,
      ...(input.startsAt === undefined
        ? []
        : ['', `${english ? 'Starts at' : '이벤트 시작'}: ${input.startsAt}`]),
      '',
      input.href,
      '',
      notice,
      input.unsubscribeHref,
    ].join('\n'),
    html: mailFrame({
      brandDomain: input.brandDomain ?? 'dreamfixo.com',
      action: {
        href: input.href,
        label: english ? 'View event' : '이벤트 확인하기',
      },
      details,
      footerLink: {
        href: input.unsubscribeHref,
        label: english
          ? 'Unsubscribe from event emails'
          : '이벤트 메일 수신 해제',
      },
      intro,
      locale,
      notes: [notice],
      still: 'dragon',
      title: input.title,
    }),
  }
}
