import type { PlanLanguage, PlanRegion } from '@/src/config/plan-markets'

export type PlanLocale = PlanLanguage
export type PlanMarket = PlanRegion

/**
 * 지금 실제로 되는 것만 적는다. 구독이나 결제가 생기기 전에는 가격을 쓰지 않는다.
 * 우리 서버 작품의 화질은 packages/core/src/capacity.ts 를 따르고, 제휴 작품은 더 높을 수 있다.
 */
export const PLAN_COPY = {
  ko: {
    htmlLang: 'ko',
    homeLabel: '드림픽소 홈',
    navLabel: '페이지 메뉴',
    accountLabel: '계정 메뉴',
    nav: ['볼 수 있는 것', '이용 방법', '이용 요금', 'FAQ'],
    login: '로그인',
    start: '시작하기',
    heroEyebrow: 'FREE TO WATCH.',
    heroLine1: '보고 싶은 모든 순간,',
    heroPrice: '지금은 무료.',
    heroDescription: '공개된 AI 영화와 드라마를 웹에서 바로 봅니다.',
    heroDescriptionTail: '가입하지 않아도 재생할 수 있어요.',
    planName: '드림픽소 이용 요금',
    recommended: '구독 없음',
    monthly: '공개 작품 감상',
    price: '무료',
    adNote: '영상 중간 광고 없음',
    details: [
      { label: '화질', value: 'HD', note: '기본 720p' },
      { label: '재생', value: '웹', note: '설치 없이' },
      { label: '회원가입', value: '무료', note: '선택' },
    ],
    startLabel: '무료로 시작하기',
    cancelNote: '카드 정보를 받지 않아요',
    scrollLabel: '더 보기',
    benefitsEyebrow: 'WHAT YOU CAN DO',
    benefitsTitle: ['부담은 없이.', '감상은 온전히.'],
    benefits: [
      {
        eyebrow: 'NO BREAKS',
        title: '이야기에 집중하세요',
        description: '재생하는 동안 광고가 끼어들지 않습니다.',
      },
      {
        eyebrow: 'ADAPTIVE HD',
        title: '끊김은 적게',
        description: '인터넷 속도에 맞춰 화질이 자동으로 바뀝니다.',
      },
      {
        eyebrow: 'TOGETHER',
        title: '만든 사람과 가까이',
        description: '작가를 팔로우하고 댓글로 감상을 나누세요.',
      },
      {
        eyebrow: 'CONTINUE',
        title: '보던 곳부터 이어서',
        description: '로그인하면 다른 기기에서도 보던 장면부터 이어집니다.',
      },
    ],
    values: [
      ['구독료', '0원'],
      ['기본 화질', 'HD'],
      ['앱 설치', '없이'],
      ['가입', '선택'],
    ],
    journeyEyebrow: 'START IN 3 STEPS',
    journeyTitle: ['복잡한 건 빼고,', '세 단계면 충분해요.'],
    journeyDescription: '가입도 결제도 없이 첫 재생까지 바로 갑니다.',
    startNow: '지금 시작하기',
    steps: [
      ['작품 고르기', '작품 목록에서 보고 싶은 이야기를 고르세요.'],
      ['바로 재생', '가입하지 않아도 바로 볼 수 있어요.'],
      ['가입하면 더', '좋아요와 댓글을 남기고 보던 곳부터 이어 보세요.'],
    ],
    includedAlt: '미래적인 공간에서 작품을 감상하는 두 사람',
    includedEyebrow: 'WHAT YOU GET',
    includedTitle: '지금 되는 것만.',
    includedDescription:
      '유료 작품이나 구독이 생기면 가격과 환불 기준을 먼저 알립니다.',
    features: [
      ['이용 요금', '무료'],
      ['기본 화질', 'HD · 720p'],
      ['영상 중간 광고', '없음'],
      ['가입 없이 재생', '가능'],
      ['이어보기', '로그인하면 가능'],
      ['좋아요·댓글', '로그인하면 가능'],
    ],
    devices: '모바일 · 태블릿 · PC 웹',
    deviceNote: '앱을 설치하지 않고 브라우저에서 봅니다.',
    joinEyebrow: 'YOUR NEXT STORY IS READY',
    joinTitle: ['오늘부터,', '마음껏 빠져보세요.'],
    joinDescription: [
      '이메일로 가입하면 바로 시작할 수 있습니다.',
      '회원가입은 무료입니다.',
    ],
    form: {
      emailLabel: '이메일 주소',
      placeholder: 'name@example.com',
      submit: '시작하기',
      hint: '무료 가입 · 결제 없음',
      error: '이메일 주소를 정확히 입력해 주세요.',
    },
    faqEyebrow: 'GOOD TO KNOW',
    faqTitle: '보기 전, 이것만 확인하세요.',
    faqDescription: '궁금한 내용을 선택하면 바로 답을 확인할 수 있어요.',
    faqs: [
      [
        '정말 무료인가요?',
        '네. 지금 공개된 작품은 모두 무료입니다. 구독이나 결제 기능이 없고 카드 정보도 받지 않습니다.',
      ],
      [
        '어떤 화질로 볼 수 있나요?',
        '기본은 HD(720p)이고, 인터넷 속도에 맞춰 자동으로 바뀝니다. 일부 제휴 작품은 더 높은 화질로 나옵니다.',
      ],
      [
        '다운로드할 수 있나요?',
        '아직 지원하지 않습니다. 브라우저에서 바로 재생합니다.',
      ],
      [
        '앞으로도 계속 무료인가요?',
        '유료 작품이나 구독이 생기면 가격과 환불 기준을 먼저 알립니다. 직접 결제하기 전에는 요금이 나가지 않습니다.',
      ],
    ],
    footer: ['자주 묻는 질문', '계정', '고객센터', '개인정보 문의'],
    copyright: '© 2026 Dreamfixo. All rights reserved.',
    mobileBarLabel: '빠른 가입',
  },
  en: {
    htmlLang: 'en',
    homeLabel: 'Dreamfixo home',
    navLabel: 'On this page',
    accountLabel: 'Account menu',
    nav: ['What you can do', 'How it works', 'Pricing', 'FAQ'],
    login: 'Sign in',
    start: 'Get started',
    heroEyebrow: 'FREE TO WATCH.',
    heroLine1: 'Every story you want.',
    heroPrice: 'Free for now.',
    heroDescription: 'Watch published AI films and series on the web.',
    heroDescriptionTail: 'No account needed to press play.',
    planName: 'Dreamfixo pricing',
    recommended: 'No subscription',
    monthly: 'Published titles',
    price: 'Free',
    adNote: 'No ads during playback',
    details: [
      { label: 'Quality', value: 'HD', note: '720p standard' },
      { label: 'Watch on', value: 'Web', note: 'no install' },
      { label: 'Account', value: 'Free', note: 'optional' },
    ],
    startLabel: 'Start for free',
    cancelNote: 'We do not ask for a card.',
    scrollLabel: 'See more',
    benefitsEyebrow: 'WHAT YOU CAN DO',
    benefitsTitle: ['Nothing to pay.', 'Nothing in the way.'],
    benefits: [
      {
        eyebrow: 'NO BREAKS',
        title: 'Stay in the story',
        description: 'No ads interrupt a title while it plays.',
      },
      {
        eyebrow: 'ADAPTIVE HD',
        title: 'Fewer stalls',
        description: 'Quality follows your connection automatically.',
      },
      {
        eyebrow: 'TOGETHER',
        title: 'Closer to the makers',
        description: 'Follow creators and share your thoughts in comments.',
      },
      {
        eyebrow: 'CONTINUE',
        title: 'Pick up where you left off',
        description: 'Sign in and continue the same scene on another device.',
      },
    ],
    values: [
      ['Subscription', 'none'],
      ['Standard quality', 'HD'],
      ['App install', 'not needed'],
      ['Account', 'optional'],
    ],
    journeyEyebrow: 'START IN 3 STEPS',
    journeyTitle: ['Nothing complicated.', 'Just three easy steps.'],
    journeyDescription:
      'Go straight to your first scene, with no sign-up and no payment.',
    startNow: 'Start now',
    steps: [
      ['Pick a title', 'Choose a story from the works page.'],
      ['Press play', 'You can watch without an account.'],
      ['Join for more', 'Like, comment, and continue where you left off.'],
    ],
    includedAlt: 'People exploring stories in a futuristic media space',
    includedEyebrow: 'WHAT YOU GET',
    includedTitle: 'Only what works today.',
    includedDescription:
      'If paid titles or a subscription arrive, we will show the price and refund terms first.',
    features: [
      ['Price', 'Free'],
      ['Standard quality', 'HD · 720p'],
      ['Ads during playback', 'None'],
      ['Watch without an account', 'Yes'],
      ['Continue watching', 'With an account'],
      ['Likes and comments', 'With an account'],
    ],
    devices: 'Mobile · tablet · desktop web',
    deviceNote: 'Watch in your browser. There is nothing to install.',
    joinEyebrow: 'YOUR NEXT STORY IS READY',
    joinTitle: ['Start today.', 'Get lost in every story.'],
    joinDescription: [
      'Enter your email to create an account.',
      'Signing up is free.',
    ],
    form: {
      emailLabel: 'Email address',
      placeholder: 'name@example.com',
      submit: 'Get started',
      hint: 'Free sign-up · No payment',
      error: 'Please enter a valid email address.',
    },
    faqEyebrow: 'GOOD TO KNOW',
    faqTitle: 'A few things before you watch.',
    faqDescription: 'Select a question to get the answer right away.',
    faqs: [
      [
        'Is it really free?',
        'Yes. Every published title is free right now. There is no subscription or checkout, and we do not ask for a card.',
      ],
      [
        'What video quality can I watch?',
        'HD (720p) is standard and adjusts to your connection. Some partner titles play in higher quality.',
      ],
      ['Can I download titles?', 'Not yet. Titles play in your browser.'],
      [
        'Will it stay free?',
        'If paid titles or a subscription arrive, we will show the price and refund terms first. You are never charged unless you pay for something yourself.',
      ],
    ],
    footer: ['FAQ', 'Account', 'Help center', 'Privacy inquiries'],
    copyright: '© 2026 Dreamfixo. All rights reserved.',
    mobileBarLabel: 'Quick sign-up',
  },
} as const

export function getPlanCopy(locale: PlanLocale) {
  return PLAN_COPY[locale]
}
