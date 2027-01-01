/**
 * 사이트에 보이는 문의 주소. 주소를 바꿀 때는 `CONTACT_EMAIL` 한 줄만 고친다.
 * 인증·비밀번호 메일의 발신 주소(`MAIL_FROM`)와는 다른 값이다.
 */
export const CONTACT_EMAIL = 'dreamfixo365@gmail.com'

export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`

/** 한 편지함으로 모두 들어오므로 제목으로 구분한다. */
export const SUPPORT_MAILTO = `${CONTACT_MAILTO}?subject=${encodeURIComponent('드림픽소 고객센터 문의')}`
export const PRIVACY_MAILTO = `${CONTACT_MAILTO}?subject=${encodeURIComponent('드림픽소 개인정보 문의')}`
