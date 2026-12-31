export type SignupLocale = 'ko' | 'en'

const KO = {
  title: '회원가입',
  subtitle: '이메일을 확인하면 바로 시작할 수 있어요.',
  email: '이메일',
  password: '비밀번호',
  passwordPlaceholder: '10자 이상',
  showPassword: '보기',
  hidePassword: '숨기기',
  displayName: '이름',
  displayNamePlaceholder: '작품과 댓글에 보이는 이름',
  handle: '아이디',
  handleEmpty: '이름을 적으면 아이디가 만들어져요.',
  handleEdit: '바꾸기',
  handleHint: '영문 소문자·숫자·밑줄 3~20자. 가입한 뒤에는 바꿀 수 없어요.',
  birthDate: '생년월일',
  birthDatePlaceholder: '8자리 숫자 (예: 19950615)',
  birthDateNote: '시청 연령 확인용',
  marketing: '소식·마케팅 메일 받기에 동의해요 (선택)',
  marketingHint: '받지 않아도 가입할 수 있고, 언제든 끌 수 있어요.',
  submit: '가입하기',
  submitting: '가입하는 중…',
  hasAccount: '이미 계정이 있나요?',
  login: '로그인',
  resend: '확인 메일 다시 보내기',
  errors: {
    email: '이메일 주소를 확인해 주세요.',
    emailTaken: '이미 가입한 이메일이에요.',
    password: '비밀번호는 10자 이상이어야 해요.',
    displayName: '이름을 적어 주세요.',
    handle: '영문 소문자·숫자·밑줄로 3~20자를 적어 주세요.',
    handleTaken: '이미 쓰고 있는 아이디예요.',
    birthDate: '생년월일 8자리를 확인해 주세요.',
    acceptTerms: '동의해야 가입할 수 있어요.',
  },
  wait: {
    title: '메일을 확인해 주세요',
    body: '메일 속 ‘이메일 인증하기’를 누르면 바로 시작돼요.',
    failedTitle: '확인 메일을 보내지 못했어요',
    failedBody: '계정은 만들어졌어요. 메일을 다시 받으면 이어서 할 수 있어요.',
    existingBody:
      '확인을 마치지 않은 계정이면 메일이 다시 가요. 이미 쓰던 계정이면 로그인해 주세요.',
    handleChanged: (handle: string) =>
      `같은 아이디가 방금 만들어져서 @${handle} 로 정했어요.`,
    openMailbox: (name: string) => `${name} 열기`,
    confirmed: '메일에서 확인했어요',
    entering: '들어가는 중…',
    notYet: '아직 확인 전이에요. 메일 속 버튼을 먼저 눌러 주세요.',
    existingNotYet:
      '아직 확인 전이거나, 전에 정한 비밀번호와 달라요. 로그인에서 다시 정할 수 있어요.',
    limited: '잠시 뒤에 다시 눌러 주세요.',
    spam: '메일이 안 보이면 스팸함도 봐 주세요.',
    resend: '다시 보내기',
    resent: '다시 보냈어요.',
    resendFailed: '지금은 보낼 수 없어요. 잠시 뒤에 다시 눌러 주세요.',
  },
}

const EN: typeof KO = {
  title: 'Create your account',
  subtitle: 'Confirm your email and you are in.',
  email: 'Email',
  password: 'Password',
  passwordPlaceholder: 'At least 10 characters',
  showPassword: 'Show',
  hidePassword: 'Hide',
  displayName: 'Name',
  displayNamePlaceholder: 'Shown on your works and comments',
  handle: 'Username',
  handleEmpty: 'We make a username from your name.',
  handleEdit: 'Change',
  handleHint:
    '3–20 lowercase letters, numbers, or underscores. It cannot be changed later.',
  birthDate: 'Date of birth',
  birthDatePlaceholder: 'YYYYMMDD (e.g. 19950615)',
  birthDateNote: 'For age-rated works',
  marketing: 'I agree to receive news and marketing emails (optional)',
  marketingHint: 'You can sign up without it and turn it off at any time.',
  submit: 'Create account',
  submitting: 'Creating your account…',
  hasAccount: 'Already have an account?',
  login: 'Sign in',
  resend: 'Resend the email',
  errors: {
    email: 'Check your email address.',
    emailTaken: 'This email is already registered.',
    password: 'Use at least 10 characters.',
    displayName: 'Enter your name.',
    handle: 'Use 3–20 lowercase letters, numbers, or underscores.',
    handleTaken: 'This username is already taken.',
    birthDate: 'Enter your date of birth as 8 digits.',
    acceptTerms: 'You need to agree before signing up.',
  },
  wait: {
    title: 'Check your email',
    body: 'Press “Verify email” in the message and you are in.',
    failedTitle: 'We could not send the email',
    failedBody: 'Your account is saved. Request the email again to continue.',
    existingBody:
      'If this account was never confirmed, a new email is on its way. If you already use it, sign in.',
    handleChanged: (handle: string) =>
      `That username was just taken, so yours is @${handle}.`,
    openMailbox: (name: string) => `Open ${name}`,
    confirmed: 'I confirmed it',
    entering: 'Signing you in…',
    notYet: 'Not confirmed yet. Press the button in the email first.',
    existingNotYet:
      'Not confirmed yet, or the password differs from the one you set before. You can reset it from sign in.',
    limited: 'Please try again in a moment.',
    spam: 'Not there? Check your spam folder.',
    resend: 'Send again',
    resent: 'Sent again.',
    resendFailed: 'We cannot send it right now. Try again in a moment.',
  },
}

export type SignupCopy = typeof KO

export function signupCopy(locale: SignupLocale): SignupCopy {
  return locale === 'en' ? EN : KO
}
