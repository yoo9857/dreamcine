'use client'

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clapperboard,
  Film,
  PenTool,
  Sparkles,
  TriangleAlert,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type SyntheticEvent,
} from 'react'

import {
  PrismaHero,
  WordsPullUp,
  WordsPullUpMultiStyle,
} from '@/components/ui/prisma-hero'

import styles from './creator-application.module.css'
import {
  CREATOR_REFERRALS,
  referralSourceLabel,
} from '@/src/content/creator-referrals'
import {
  CREATOR_SURVEY_NOTICE,
  CREATOR_SURVEY_QUESTIONS,
  EMPTY_CREATOR_SURVEY_ANSWERS,
  creatorSurveyAnswerLabels,
  creatorSurveyPayload,
  toggleCreatorSurveyAnswer,
  type CreatorSurveyAnswers,
} from '@/src/content/creator-survey'

const guides = [
  {
    id: 'about',
    menu: '우리들은?',
    eyebrow: 'WE ARE ILOG',
    title: '새로운 도구로, 오래 남을 이야기.',
    lead: 'ilog는 AI 영화와 드라마를 만들고, 창작자와 관객을 연결하는 영상 플랫폼입니다.',
  },
  {
    id: 'tracks',
    menu: '모집 분야',
    eyebrow: 'FIND YOUR ROLE',
    title: '어떤 역할로 함께하고 싶나요?',
    lead: '경력보다 작품에 담긴 시선과 협업 의지를 봅니다.',
  },
  {
    id: 'process',
    menu: '지원 절차',
    eyebrow: 'YOUR NEXT STEPS',
    title: '제출하면 이렇게 진행돼요.',
    lead: '영업일 기준 14일 안에 다음 단계 대상자에게 이메일로 연락드립니다.',
  },
  {
    id: 'benefits',
    menu: '혜택',
    eyebrow: 'CREATE TOGETHER',
    title: 'ilog에서 함께할 기회',
    lead: '작품 검토와 미팅 후, 함께할 제작 방향을 정합니다.',
  },
  {
    id: 'faq',
    menu: 'Q&A',
    eyebrow: 'BEFORE YOU APPLY',
    title: '지원 전 궁금한 점',
    lead: '',
  },
  {
    id: 'status',
    menu: '접수현황',
    eyebrow: 'APPLICATION RECEIPT',
    title: '접수현황',
    lead: '이 탭에서 제출한 최근 지원서의 접수 내역입니다.',
  },
] as const
type Guide = (typeof guides)[number]['id']
type Screen = 'top' | 'apply' | Guide
const screens: readonly Screen[] = [
  'top',
  'apply',
  ...guides.map(({ id }) => id),
]
const aboutFacts = [
  ['누구와', '감독 · 작가 · AI 비주얼 아티스트 · 프로듀서'],
  ['무엇을', 'AI 영화와 드라마, 인물과 세계를 함께 만듭니다.'],
  ['어떻게', '작품 검토와 온라인 미팅을 거쳐 제작 방향을 찾습니다.'],
] as const
const tracks = [
  [
    '연출 · 감독',
    '장면의 리듬과 작품의 방향을 설계하고 제작을 이끌어요.',
    Clapperboard,
  ],
  ['작가 · 스토리', '아이디어를 인물, 세계관, 시나리오로 발전시켜요.', PenTool],
  [
    'AI 비주얼 아티스트',
    'AI 도구로 작품에 필요한 이미지와 영상을 만들어요.',
    Sparkles,
  ],
  ['프로듀서 · 사운드', '제작을 연결하거나 작품의 소리를 만들어요.', Film],
  [
    '그 외 · 복합 분야',
    '여러 역할을 함께 하거나 새로운 분야를 실험해요.',
    Sparkles,
  ],
] as const
const applicationProcess = [
  ['01', '지원서 접수', '작품 링크와 만들고 싶은 이야기를 보내주세요.', ''],
  [
    '02',
    '작품 검토',
    '작품에 담긴 관점과 성장 가능성을 살펴봅니다.',
    '영업일 14일 안에 이메일 연락',
  ],
  ['03', '온라인 미팅', '다음 단계 대상자와 협업 방향을 이야기합니다.', ''],
  [
    '04',
    '프로젝트 매칭',
    '선정된 크리에이터에게 맞는 제작 트랙을 제안합니다.',
    '',
  ],
] as const
const benefits = [
  {
    icon: Clapperboard,
    title: '프로젝트 매칭',
    description: '선정된 크리에이터에게 맞는 제작 트랙을 제안합니다.',
  },
  {
    icon: PenTool,
    title: '작품에 대한 대화',
    description: '온라인 미팅에서 작업 방식과 다음 이야기를 나눕니다.',
  },
  {
    icon: Sparkles,
    title: '다양한 분야의 협업',
    description: '연출, 스토리, 비주얼, 사운드의 시선이 함께 만납니다.',
  },
] as const
const faqs = [
  [
    '경력이 많지 않아도 지원할 수 있나요?',
    '국적·경력·학력 제한은 없습니다. 공개할 포트폴리오와 만들고 싶은 이야기가 있다면 지원해 주세요. 작품의 관점과 성장 가능성도 함께 봅니다.',
  ],
  [
    '포트폴리오는 어떻게 제출하나요?',
    'YouTube, Vimeo, 개인 웹사이트 등 작품을 볼 수 있는 링크를 최대 3개까지 넣어주세요. 대표 링크 하나는 필수이고 나머지는 선택입니다. 비공개 링크는 열람 권한을 확인해 주세요.',
  ],
  [
    '지원 내용을 수정할 수 있나요?',
    '같은 이메일로 지원서를 다시 제출하면 최신 내용으로 갱신됩니다. 수정한 이름, 작품 링크, 소개 내용을 다시 보내주세요.',
  ],
  [
    '지원하면 바로 프로젝트에 참여하나요?',
    '접수 후 작품 검토와 온라인 미팅을 거칩니다. 선정된 크리에이터에게 제작 트랙을 제안하며, 접수만으로 참여가 확정되지는 않습니다.',
  ],
] as const
const afterSubmit = ['접수', '작품 검토 · 영업일 14일', '온라인 미팅'] as const
const steps = [
  {
    title: '어떻게 불러드릴까요?',
    label: '기본 정보',
    description: '이름과 연락받을 이메일을 알려주세요.',
  },
  {
    title: '아이로그를 알게된 경로는 어디인가요?',
    label: '알게 된 경로',
    description: '이번 지원을 결정하게 된 경로 하나를 선택해 주세요.',
  },
  {
    title: '당신의 작품을 보여주세요.',
    label: '작품 링크',
    description: '대표 작품부터 최대 3개까지. 링크 하나로도 지원할 수 있어요.',
  },
  {
    title: '당신이 추구하는 장면은?',
    label: '창작 방향·경험',
    description: '추구하는 분위기와 스타일, 만들고 싶은 작품을 알려주세요.',
  },
  {
    title: '가격·공개 방식 설문',
    label: '설문(선택)',
    description: CREATOR_SURVEY_NOTICE,
  },
  {
    title: '마지막으로 확인해 주세요.',
    label: '확인·제출',
    description: '연락처와 작품 링크를 확인한 뒤 제출해 주세요.',
  },
] as const
const surveyStep = 4
const reviewStep = 5

interface Receipt {
  id: string
  receivedAt: string
}
const receiptKey = 'ilog-creator-application-receipt'
function readReceipt(): Receipt | null {
  try {
    const raw = sessionStorage.getItem(receiptKey)
    const value: unknown = raw ? JSON.parse(raw) : null
    if (
      typeof value === 'object' &&
      value !== null &&
      'id' in value &&
      typeof value.id === 'string' &&
      'receivedAt' in value &&
      typeof value.receivedAt === 'string'
    )
      return { id: value.id, receivedAt: value.receivedAt }
    return null
  } catch {
    return null
  }
}
type SubmitState =
  | { status: 'idle' }
  | { status: 'submitting' }
  | { status: 'success'; id: string }
  | { status: 'error'; message: string }
interface Application {
  displayName: string
  email: string
  referralSource: string
  portfolioUrl: string
  additionalPortfolioUrls: string[]
  experience: string
  pitch: string
  survey?: NonNullable<ReturnType<typeof creatorSurveyPayload>>
  privacyConsent: boolean
  companyWebsite: string
}

function classes(...names: (string | undefined | false)[]) {
  return names.filter(Boolean).join(' ')
}
/** 창작 방향의 첫 문장. 넘치는 부분은 화면에서 말줄임으로 자른다. */
function firstSentence(text: string) {
  return /^[^.!?\n]+[.!?]?/u.exec(text.trim())?.[0] ?? text.trim()
}

/** 워드마크. 첫 화면의 큰 글자와 같은 요소를 위 막대에서도 그대로 쓴다. */
function Wordmark() {
  return <WordsPullUp text="ILOG" showAsterisk />
}

function ReceiptNumber({ id }: { id: string }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  )
  useEffect(() => {
    if (copyState === 'idle') return
    const timer = window.setTimeout(() => {
      setCopyState('idle')
    }, 2400)
    return () => {
      window.clearTimeout(timer)
    }
  }, [copyState])
  async function copy() {
    try {
      await navigator.clipboard.writeText(id)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }
  return (
    <div className={styles.receiptNumber}>
      <div>
        <span>접수 번호</span>
        <code>{id}</code>
      </div>
      <button
        type="button"
        className={classes(styles.ghostButton, styles.smallButton)}
        onClick={() => {
          void copy()
        }}
      >
        {copyState === 'copied' ? (
          <>
            <Check size={16} aria-hidden="true" /> 복사됨
          </>
        ) : (
          '복사'
        )}
      </button>
      <p aria-live="polite" data-state={copyState}>
        {copyState === 'copied'
          ? '접수 번호를 복사했어요.'
          : copyState === 'failed'
            ? '복사하지 못했어요. 번호를 직접 선택해 복사해 주세요.'
            : ''}
      </p>
    </div>
  )
}

export function CreatorApplicationExperience() {
  const [screen, setScreen] = useState<Screen>('top')
  const [ready, setReady] = useState(false)
  const [step, setStep] = useState(0)
  const [furthest, setFurthest] = useState(0)
  const [selectedReferral, setSelectedReferral] = useState('')
  const [pitchLength, setPitchLength] = useState(0)
  const [survey, setSurvey] = useState<CreatorSurveyAnswers>(
    EMPTY_CREATOR_SURVEY_ANSWERS,
  )
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitState, setSubmitState] = useState<SubmitState>({
    status: 'idle',
  })
  const [review, setReview] = useState<Application | null>(null)
  const [faqIndex, setFaqIndex] = useState(0)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const menuRef = useRef<HTMLElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const successRef = useRef<HTMLDivElement>(null)
  const pendingFocus = useRef<string | null>(null)
  const clearedBySpace = useRef(false)
  const previous = useRef({ screen, step })

  useEffect(() => {
    const hashScreen = () => {
      const next = screens.find(
        (value) => value === window.location.hash.slice(1),
      )
      if (next) setScreen(next)
    }
    hashScreen()
    setReady(true)
    setReceipt(readReceipt())
    window.addEventListener('hashchange', hashScreen)
    return () => {
      window.removeEventListener('hashchange', hashScreen)
    }
  }, [])
  useEffect(() => {
    if (!receipt) return
    try {
      sessionStorage.setItem(receiptKey, JSON.stringify(receipt))
    } catch {
      return
    }
  }, [receipt])

  const reset = useCallback(() => {
    setStep(0)
    setFurthest(0)
    setSelectedReferral('')
    setPitchLength(0)
    setSurvey(EMPTY_CREATOR_SURVEY_ANSWERS)
    setReview(null)
    setFieldErrors({})
    setSubmitState({ status: 'idle' })
  }, [])
  function focusField(name: string) {
    const target = formRef.current?.elements.namedItem(name)
    const field = target instanceof RadioNodeList ? target[0] : target
    if (!(field instanceof HTMLElement)) return
    field.focus({ preventScroll: true })
    field.scrollIntoView({ block: 'center' })
  }
  useEffect(() => {
    if (previous.current.screen === screen && previous.current.step === step)
      return
    previous.current = { screen, step }
    window.scrollTo({ top: 0 })
    menuRef.current
      ?.querySelector('[aria-current]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (screen !== 'apply') return
    if (pendingFocus.current) {
      focusField(pendingFocus.current)
      pendingFocus.current = null
    } else titleRef.current?.focus({ preventScroll: true })
  }, [screen, step])
  useEffect(() => {
    if (submitState.status !== 'success') return
    // 접수 화면을 떠나면 다음 지원서를 새로 쓸 수 있게 비운다. 접수 내역은 접수현황에 남는다.
    if (screen === 'apply') successRef.current?.focus({ preventScroll: true })
    else reset()
  }, [reset, screen, submitState.status])

  function navigate(event: MouseEvent<HTMLAnchorElement>, next: Screen) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    window.history.replaceState(null, '', `#${next}`)
    setScreen(next)
  }
  function goToStep(next: number) {
    setStep(next)
    setFurthest((current) => Math.max(current, next))
  }
  function readForm(formElement: HTMLFormElement): Application {
    const data = new FormData(formElement)
    const field = (name: string) => {
      const value = data.get(name)
      return typeof value === 'string' ? value.trim() : ''
    }
    const surveyPayload = creatorSurveyPayload(survey)
    return {
      displayName: field('displayName'),
      email: field('email'),
      referralSource: field('referralSource'),
      portfolioUrl: field('portfolioUrl'),
      additionalPortfolioUrls: [
        field('portfolioUrl2'),
        field('portfolioUrl3'),
      ].filter(Boolean),
      experience: field('experience'),
      pitch: field('pitch'),
      ...(surveyPayload === undefined ? {} : { survey: surveyPayload }),
      privacyConsent: data.get('privacyConsent') === 'on',
      companyWebsite: field('companyWebsite'),
    }
  }
  function errorFor(name: string) {
    return fieldErrors[name] ? (
      <p className={styles.fieldError} id={`${name}-error`}>
        <TriangleAlert size={16} aria-hidden="true" />
        {fieldErrors[name]}
      </p>
    ) : null
  }
  function invalidProps(name: string, hint?: string) {
    return {
      'aria-invalid': Boolean(fieldErrors[name]),
      'aria-describedby':
        [hint, fieldErrors[name] ? `${name}-error` : undefined]
          .filter(Boolean)
          .join(' ') || undefined,
    }
  }
  function validate(form: HTMLFormElement, all = false) {
    const body = readForm(form)
    const errors: Record<string, string> = {}
    if (all || step === 0) {
      if (body.displayName.length < 2)
        errors.displayName = '이름은 2자 이상 입력해 주세요.'
      if (
        !body.email ||
        !(form.elements.namedItem('email') as HTMLInputElement).validity.valid
      )
        errors.email = '이메일 주소를 정확히 입력해 주세요.'
    }
    if ((all || step === 1) && !body.referralSource)
      errors.referralSource = '알게 된 경로를 하나 선택해 주세요.'
    if (all || step === 2) {
      if (
        !body.portfolioUrl ||
        !(form.elements.namedItem('portfolioUrl') as HTMLInputElement).validity
          .valid ||
        !/^https?:\/\//iu.test(body.portfolioUrl)
      )
        errors.portfolioUrl =
          'https:// 또는 http://로 시작하는 작품 링크를 입력해 주세요.'
      for (const name of ['portfolioUrl2', 'portfolioUrl3']) {
        const input = form.elements.namedItem(name) as HTMLInputElement
        if (
          input.value.trim() &&
          (!input.validity.valid || !/^https?:\/\//iu.test(input.value.trim()))
        )
          errors[name] =
            'https:// 또는 http://로 시작하는 작품 링크를 입력해 주세요.'
      }
    }
    if ((all || step === 3) && body.pitch.length < 40)
      errors.pitch = `앞뒤 공백을 제외하고 40자 이상 적어주세요. 현재 ${String(body.pitch.length)}자예요.`
    if ((all || step === reviewStep) && !body.privacyConsent)
      errors.privacyConsent = '개인정보 수집·이용에 동의해 주세요.'
    setFieldErrors(errors)
    const first = Object.keys(errors)[0]
    if (!first) return true
    const errorStep = ['displayName', 'email'].includes(first)
      ? 0
      : first === 'referralSource'
        ? 1
        : first.startsWith('portfolioUrl')
          ? 2
          : first === 'pitch'
            ? 3
            : reviewStep
    if (errorStep === step) focusField(first)
    else {
      pendingFocus.current = first
      setStep(errorStep)
    }
    return false
  }
  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitState.status === 'submitting') return
    const form = event.currentTarget
    if (step < steps.length - 1) {
      if (validate(form)) {
        setReview(readForm(form))
        goToStep(step + 1)
      }
      return
    }
    if (!validate(form, true)) return
    setSubmitState({ status: 'submitting' })
    try {
      const response = await fetch('/api/creator-applications', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(readForm(form)),
      })
      const payload = (await response.json()) as { id?: string }
      if (!response.ok || !payload.id) {
        setSubmitState({
          status: 'error',
          message:
            response.status === 429
              ? '오늘 접수 횟수를 초과했습니다. 내일 다시 시도해 주세요.'
              : '접수하지 못했습니다. 작성 내용은 유지되니 다시 시도해 주세요.',
        })
        return
      }
      setSubmitState({ status: 'success', id: payload.id })
      setReceipt({ id: payload.id, receivedAt: new Date().toISOString() })
    } catch {
      setSubmitState({
        status: 'error',
        message: '연결을 확인하고 다시 시도해 주세요. 작성 내용은 유지됩니다.',
      })
    }
  }

  const stage = steps[step] ?? steps[0]
  const applying = screen === 'apply'
  const submitting = submitState.status === 'submitting'
  const submitted = submitState.status === 'success'
  const surveyAnswers = creatorSurveyAnswerLabels(survey)
  const surveySummary =
    surveyAnswers.length === 0
      ? '답하지 않음 (선택 사항)'
      : `${String(CREATOR_SURVEY_QUESTIONS.length)}문항 중 ${String(surveyAnswers.length)}문항 답함`
  /** 끝낸 단계 옆에 적는 한 줄. 다음 단계로 넘어갈 때 읽어 둔 내용에서 만든다. */
  const stepSummaries = review
    ? [
        review.displayName,
        referralSourceLabel(review.referralSource),
        `링크 ${String(1 + review.additionalPortfolioUrls.length)}개`,
        firstSentence(review.pitch),
        surveyAnswers.length === 0
          ? '답하지 않음'
          : `${String(surveyAnswers.length)}문항 답함`,
        '접수 완료',
      ]
    : []
  const applyLink = (label: string) => (
    <a
      href="#apply"
      className={styles.primaryButton}
      onClick={(event) => {
        navigate(event, 'apply')
      }}
    >
      {label} <ArrowRight size={18} aria-hidden="true" />
    </a>
  )

  return (
    <main
      className={styles.page}
      id="creator-application-page"
      data-ready={ready}
      data-screen={screen}
    >
      {/* 배경으로만 쓴다. 첫 화면의 글은 이 화면의 글자 단계에 맞춰 아래에서 직접 그린다. */}
      <PrismaHero
        videoSrc="/brand/creator/ilog-cinematic-loop.mp4"
        posterSrc="/brand/creator/ilog-cinematic-poster.jpg"
        backgroundOnly={screen !== 'top'}
        contentReady={false}
        showNavigation={false}
        className={styles.pageBackground ?? ''}
      />
      <header className={styles.bar}>
        <a
          href="/"
          className={
            screen === 'top'
              ? classes(styles.barMark, styles.barCall)
              : classes(styles.wordmark, styles.barMark)
          }
          aria-label="ilog 홈"
        >
          {/* 첫 화면은 큰 워드마크가 있어 위에는 이름표만 둔다. */}
          {screen === 'top' ? 'ILOG · CREATOR CALL' : <Wordmark />}
        </a>
        {applying ? (
          <div className={styles.notch}>
            <p className={styles.barLabel}>크리에이터 지원서</p>
          </div>
        ) : null}
        {applying ? (
          <a
            href="#top"
            className={classes(
              styles.ghostButton,
              styles.smallButton,
              styles.barAction,
            )}
            onClick={(event) => {
              navigate(event, 'top')
            }}
          >
            <span className={styles.wideOnly}>안내로 돌아가기</span>
            <span className={styles.compactOnly}>
              닫기 <X size={16} aria-hidden="true" />
            </span>
          </a>
        ) : (
          <div className={styles.notch}>
            <nav
              className={styles.menu}
              aria-label="크리에이터 모집 페이지"
              ref={menuRef}
            >
              {guides.map(({ id, menu }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  aria-current={screen === id ? 'page' : undefined}
                  onClick={(event) => {
                    navigate(event, id)
                  }}
                >
                  {menu}
                </a>
              ))}
            </nav>
            <a
              href="#apply"
              className={classes(
                styles.primaryButton,
                styles.smallButton,
                styles.barAction,
              )}
              onClick={(event) => {
                navigate(event, 'apply')
              }}
            >
              지원하기 <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        )}
        {screen === 'top' ? (
          <p className={styles.barNote}>상시 모집 · 순차 검토</p>
        ) : null}
      </header>
      <div className={styles.workspace}>
        <div className={styles.landing} hidden={screen !== 'top'}>
          <div
            className={classes(styles.wordmark, styles.landingMark)}
            aria-hidden="true"
          >
            <Wordmark />
          </div>
          <div className={styles.landingCard}>
            <p className={styles.eyebrow}>새로운 시선, 다음 이야기.</p>
            <h1 id="creator-call-title">AI 영화와 드라마, 함께 만들어요.</h1>
            <p className={styles.lead}>
              감독, 작가, AI 비주얼 아티스트, 프로듀서를 모집합니다. 작품 링크와
              만들고 싶은 이야기로 당신의 다음 장면을 시작하세요.
            </p>
            <div className={styles.dock}>
              <a
                href="#apply"
                className={classes(styles.primaryButton, styles.heroButton)}
                onClick={(event) => {
                  navigate(event, 'apply')
                }}
              >
                지금 지원서 작성하기
                <span aria-hidden="true">
                  <ArrowRight size={19} />
                </span>
              </a>
            </div>
            <p className={styles.note}>
              로그인 없이 지원 · 별도 파일 첨부 없음
            </p>
          </div>
        </div>

        <section
          className={styles.application}
          hidden={!applying}
          aria-label="크리에이터 지원서"
        >
          <aside className={styles.applyAside}>
            <div className={styles.applyIntro}>
              <p className={styles.eyebrow}>ILOG · CREATOR APPLICATION</p>
              <h2>
                새로운 시선이
                <br />
                <span>다음 장면이 됩니다.</span>
              </h2>
            </div>
            <ol className={styles.steps}>
              {steps.map(({ label }, index) => {
                const current = !submitted && step === index
                const done = submitted || (!current && index < furthest)
                return (
                  <li
                    key={label}
                    aria-current={current ? 'step' : undefined}
                    data-done={done}
                  >
                    <span className={styles.stepDot} aria-hidden="true">
                      {done ? (
                        <Check size={14} strokeWidth={3} />
                      ) : (
                        `0${String(index + 1)}`
                      )}
                    </span>
                    <span className={styles.stepName}>
                      {label}
                      {done && stepSummaries[index] ? (
                        <small>{stepSummaries[index]}</small>
                      ) : null}
                    </span>
                  </li>
                )
              })}
            </ol>
            <p className={styles.asideNote}>
              단계를 이동해도 작성한 내용은 유지됩니다. 같은 이메일로 다시
              제출하면 최신 내용으로 갱신됩니다.
            </p>
          </aside>
          {submitted ? (
            <div
              className={styles.success}
              id="apply"
              ref={successRef}
              role="status"
              tabIndex={-1}
            >
              <div className={styles.successBody}>
                <span className={styles.successMark} aria-hidden="true">
                  <Check size={32} strokeWidth={2.5} />
                </span>
                <h2>지원서가 접수됐어요.</h2>
                <p className={styles.lead}>
                  영업일 기준 14일 이내에 다음 단계 대상자에게 입력한 이메일로
                  연락드립니다.
                </p>
                <ReceiptNumber id={submitState.id} />
                <ol className={styles.afterSubmit}>
                  {afterSubmit.map((label, index) => (
                    <li key={label} data-done={index === 0}>
                      <span aria-hidden="true">
                        {index === 0 ? (
                          <Check size={14} strokeWidth={3} />
                        ) : null}
                      </span>
                      {label}
                    </li>
                  ))}
                </ol>
                <div className={styles.dock}>
                  <a
                    href="#status"
                    className={styles.primaryButton}
                    onClick={(event) => {
                      navigate(event, 'status')
                    }}
                  >
                    접수현황 보기
                  </a>
                  <a
                    href="#top"
                    className={styles.ghostButton}
                    onClick={(event) => {
                      navigate(event, 'top')
                    }}
                  >
                    첫 화면으로
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <form
              id="apply"
              className={styles.form}
              ref={formRef}
              noValidate
              onSubmit={(event) => {
                void submit(event)
              }}
              aria-labelledby="form-step-title"
              aria-busy={submitting}
            >
              <div className={styles.formBody} data-step={step}>
                <div className={styles.stepMeta}>
                  <p>
                    <span>{stage.label}</span>
                    <span>
                      {step + 1} / {steps.length}
                    </span>
                  </p>
                  <span className={styles.stepBar} aria-hidden="true">
                    {steps.map(({ label }, index) => (
                      <i key={label} data-on={index <= step} />
                    ))}
                  </span>
                </div>
                <div className={styles.formHeading}>
                  <h2 id="form-step-title" tabIndex={-1} ref={titleRef}>
                    {stage.title}
                  </h2>
                  <p id="form-step-description">{stage.description}</p>
                </div>
                <fieldset className={styles.formFields} disabled={submitting}>
                  <legend className={styles.srOnly}>
                    크리에이터 지원 정보
                  </legend>
                  <label className={styles.honeypot} aria-hidden="true">
                    회사 웹사이트
                    <input
                      name="companyWebsite"
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </label>
                  <div className={styles.stage} hidden={step !== 0}>
                    <div className={styles.field}>
                      <label>
                        <span>
                          이름 또는 활동명 <b>*</b>
                        </span>
                        <input
                          name="displayName"
                          autoComplete="name"
                          placeholder="2자 이상 입력해 주세요"
                          required
                          minLength={2}
                          maxLength={80}
                          {...invalidProps('displayName')}
                        />
                      </label>
                      {errorFor('displayName')}
                    </div>
                    <div className={styles.field}>
                      <label>
                        <span>
                          연락받을 이메일 <b>*</b>
                        </span>
                        <input
                          name="email"
                          type="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          required
                          maxLength={254}
                          {...invalidProps('email')}
                        />
                      </label>
                      {errorFor('email')}
                    </div>
                  </div>
                  <fieldset
                    className={styles.choiceGroup}
                    hidden={step !== 1}
                    {...invalidProps('referralSource')}
                  >
                    <legend className={styles.srOnly}>알게 된 경로 *</legend>
                    <div className={styles.tiles}>
                      {CREATOR_REFERRALS.map(({ value, label }) => (
                        <label
                          key={value}
                          className={classes(styles.choice, styles.tile)}
                        >
                          <input
                            type="radio"
                            name="referralSource"
                            value={value}
                            required
                            checked={selectedReferral === value}
                            onChange={() => {
                              setSelectedReferral(value)
                            }}
                            {...invalidProps('referralSource')}
                          />
                          <span>
                            <Check size={14} strokeWidth={3} aria-hidden />
                            {label}
                          </span>
                        </label>
                      ))}
                    </div>
                    {errorFor('referralSource')}
                  </fieldset>
                  <div
                    className={classes(styles.stage, styles.linkStage)}
                    hidden={step !== 2}
                  >
                    <div className={styles.field}>
                      <label>
                        <span>
                          대표 작품·포트폴리오 링크 <b>*</b>
                        </span>
                        <input
                          name="portfolioUrl"
                          type="url"
                          inputMode="url"
                          placeholder="https://www.youtube.com/watch?v=…"
                          required
                          maxLength={500}
                          {...invalidProps('portfolioUrl', 'portfolio-hint')}
                        />
                      </label>
                      {errorFor('portfolioUrl')}
                    </div>
                    {[2, 3].map((number) => {
                      const name = `portfolioUrl${String(number)}`
                      return (
                        <div className={styles.field} key={name}>
                          <label>
                            <span>
                              작품 링크 {number} <em>선택</em>
                            </span>
                            <input
                              name={name}
                              type="url"
                              inputMode="url"
                              placeholder="https://"
                              maxLength={500}
                              {...invalidProps(name, 'portfolio-hint')}
                            />
                          </label>
                          {errorFor(name)}
                        </div>
                      )
                    })}
                    <p className={styles.hint} id="portfolio-hint">
                      <strong>YouTube · Vimeo · 개인 웹사이트 등</strong>
                      비공개 링크는 열람 권한을 확인해 주세요.
                    </p>
                  </div>
                  <div className={styles.stage} hidden={step !== 3}>
                    <div className={styles.field}>
                      <label>
                        <span>
                          추구하는 창작 방향 <b>*</b>
                        </span>
                        <textarea
                          className={styles.pitch}
                          name="pitch"
                          rows={4}
                          required
                          minLength={40}
                          maxLength={2000}
                          placeholder="예: 몽환적인 판타지 · 인물 중심의 서사"
                          onChange={(event) => {
                            setPitchLength(
                              event.currentTarget.value.trim().length,
                            )
                          }}
                          {...invalidProps('pitch', 'pitch-hint')}
                        />
                      </label>
                      <p className={styles.counter}>
                        <span id="pitch-hint">40~2,000자</span>
                        <span>{pitchLength.toLocaleString()} / 2,000자</span>
                      </p>
                      {errorFor('pitch')}
                    </div>
                    <div className={styles.field}>
                      <label>
                        <span>
                          주요 경험과 사용 도구 <em>선택</em>
                        </span>
                        <textarea
                          name="experience"
                          rows={2}
                          maxLength={1200}
                          placeholder="예: 단편 집필 / Runway, Kling"
                        />
                      </label>
                    </div>
                  </div>
                  <div
                    className={styles.survey}
                    hidden={step !== surveyStep}
                    role="group"
                    aria-label="설문 (선택)"
                    aria-describedby="form-step-description"
                  >
                    {CREATOR_SURVEY_QUESTIONS.map((question) => {
                      const selected = survey[question.key]
                      const hint = question.multiple
                        ? '여러 개 선택'
                        : '하나 선택 · 다시 누르면 해제'
                      return (
                        <fieldset
                          key={question.key}
                          className={styles.question}
                        >
                          <legend className={styles.srOnly}>
                            {question.title} ({hint})
                          </legend>
                          <p aria-hidden="true">
                            {question.title}
                            <small>{hint}</small>
                          </p>
                          <div
                            className={
                              question.multiple ? styles.chips : styles.scale
                            }
                          >
                            {question.options.map(({ value, label }) => {
                              const checked = selected.includes(value)
                              const toggle = () => {
                                setSurvey(
                                  toggleCreatorSurveyAnswer(
                                    survey,
                                    question,
                                    value,
                                  ),
                                )
                              }
                              return (
                                <label key={value} className={styles.choice}>
                                  {question.multiple ? (
                                    <input
                                      type="checkbox"
                                      name={`survey-${question.key}`}
                                      value={value}
                                      checked={checked}
                                      onChange={toggle}
                                    />
                                  ) : (
                                    // 고른 칸을 다시 누르면 change 없이 click 만 온다. 고른 칸에서 누른
                                    // 스페이스는 브라우저가 아무 일도 하지 않아 키 입력에서 직접 비운다.
                                    <input
                                      type="radio"
                                      name={`survey-${question.key}`}
                                      value={value}
                                      checked={checked}
                                      onChange={() => {
                                        if (!checked) toggle()
                                      }}
                                      onClick={() => {
                                        if (checked) toggle()
                                      }}
                                      onKeyDown={(event) => {
                                        if (event.key !== ' ' || !checked)
                                          return
                                        event.preventDefault()
                                        clearedBySpace.current = true
                                        toggle()
                                      }}
                                      onKeyUp={(event) => {
                                        if (
                                          event.key !== ' ' ||
                                          !clearedBySpace.current
                                        )
                                          return
                                        event.preventDefault()
                                        clearedBySpace.current = false
                                      }}
                                    />
                                  )}
                                  <span>
                                    <Check
                                      size={14}
                                      strokeWidth={3}
                                      aria-hidden
                                    />
                                    {label}
                                  </span>
                                </label>
                              )
                            })}
                          </div>
                        </fieldset>
                      )
                    })}
                  </div>
                  <div className={styles.stage} hidden={step !== reviewStep}>
                    {review ? (
                      <dl className={styles.review}>
                        <div>
                          <dt>지원자</dt>
                          <dd>
                            <span title={review.email}>
                              {review.displayName} · {review.email}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setStep(0)
                              }}
                              aria-label="이름과 이메일 수정"
                            >
                              수정
                            </button>
                          </dd>
                        </div>
                        <div>
                          <dt>알게 된 경로</dt>
                          <dd>
                            <span>
                              {referralSourceLabel(review.referralSource)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setStep(1)
                              }}
                              aria-label="알게 된 경로 수정"
                            >
                              수정
                            </button>
                          </dd>
                        </div>
                        <div>
                          <dt>작품 링크</dt>
                          <dd>
                            <span title={review.portfolioUrl}>
                              {1 + review.additionalPortfolioUrls.length}개 ·{' '}
                              {review.portfolioUrl}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setStep(2)
                              }}
                              aria-label="작품 링크 수정"
                            >
                              수정
                            </button>
                          </dd>
                        </div>
                        <div>
                          <dt>창작 방향</dt>
                          <dd>
                            <span title={review.pitch}>
                              {firstSentence(review.pitch)}
                              <small title={review.experience}>
                                경험·도구 ·{' '}
                                <span>
                                  {review.experience || '작성하지 않음'}
                                </span>
                              </small>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setStep(3)
                              }}
                              aria-label="창작 방향과 경험 수정"
                            >
                              수정
                            </button>
                          </dd>
                        </div>
                        <div>
                          <dt>설문</dt>
                          <dd>
                            <span
                              title={surveyAnswers
                                .map(
                                  ({ title, labels }) =>
                                    `${title}: ${labels.join(', ')}`,
                                )
                                .join(' / ')}
                            >
                              {surveySummary}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setStep(surveyStep)
                              }}
                              aria-label="설문 답변 수정"
                            >
                              수정
                            </button>
                          </dd>
                        </div>
                      </dl>
                    ) : null}
                    <div className={styles.agree}>
                      <label className={styles.consent}>
                        <input
                          name="privacyConsent"
                          type="checkbox"
                          required
                          {...invalidProps('privacyConsent', 'consent-hint')}
                        />
                        <i aria-hidden="true">
                          <Check size={16} strokeWidth={3} />
                        </i>
                        <span>개인정보 수집·이용에 동의합니다. (필수)</span>
                      </label>
                      <p className={styles.privacyNote} id="consent-hint">
                        입력 정보는 지원 검토와 유입 경로 통계에 사용합니다.
                        삭제 요청:{' '}
                        <a href="mailto:privacy@ilog.kr">privacy@ilog.kr</a>
                      </p>
                      {errorFor('privacyConsent')}
                      {submitState.status === 'error' ? (
                        <p className={styles.fieldError} role="alert">
                          <TriangleAlert size={16} aria-hidden="true" />
                          {submitState.message}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </fieldset>
              </div>
              <div className={classes(styles.formActions, styles.dock)}>
                {step > 0 ? (
                  <button
                    className={classes(styles.ghostButton, styles.backButton)}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setStep(step - 1)
                    }}
                  >
                    <ArrowLeft size={18} aria-hidden="true" />
                    <span>이전</span>
                  </button>
                ) : null}
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={submitting}
                >
                  {submitting
                    ? '접수 중…'
                    : step < steps.length - 1
                      ? '다음 단계'
                      : '지원서 제출하기'}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
        </section>

        <section
          className={styles.guide}
          hidden={screen === 'top' || applying}
          aria-label="크리에이터 모집 안내"
        >
          <div className={styles.guideLead}>
            {guides.map(({ id, eyebrow, title, lead }) => (
              <div
                key={id}
                className={styles.guideIntro}
                hidden={screen !== id}
              >
                <p className={styles.eyebrow}>{eyebrow}</p>
                <h2 id={`${id}-title`}>{title}</h2>
                {lead ? <p className={styles.lead}>{lead}</p> : null}
              </div>
            ))}
            <div className={styles.dock}>{applyLink('지원서 작성하기')}</div>
          </div>
          <div className={styles.guideBody}>
            <section hidden={screen !== 'about'} aria-labelledby="about-title">
              <div className={styles.statement}>
                <WordsPullUpMultiStyle
                  segments={[
                    { text: '당신의 시선이' },
                    {
                      text: '다음 장면이 됩니다.',
                      className: styles.statementAccent ?? '',
                    },
                  ]}
                />
              </div>
              <dl className={styles.facts}>
                {aboutFacts.map(([term, detail]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{detail}</dd>
                  </div>
                ))}
              </dl>
              <p className={styles.note}>
                공개할 포트폴리오가 있다면 국적·경력·학력과 관계없이 지원할 수
                있어요.
              </p>
            </section>
            <section
              hidden={screen !== 'tracks'}
              aria-labelledby="tracks-title"
            >
              <ul className={styles.tracks}>
                {tracks.map(([title, description, Icon]) => (
                  <li key={title}>
                    <a
                      href="#apply"
                      onClick={(event) => {
                        setStep(0)
                        navigate(event, 'apply')
                      }}
                    >
                      <Icon size={24} aria-hidden="true" />
                      <span>
                        <strong>{title}</strong>
                        {description}
                      </span>
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            <section
              hidden={screen !== 'process'}
              aria-labelledby="process-title"
            >
              <ol className={styles.timeline}>
                {applicationProcess.map(
                  ([number, title, description, emphasis]) => (
                    <li key={number}>
                      <span aria-hidden="true">{number}</span>
                      <div>
                        <h3>
                          {title}
                          {emphasis ? <em>{emphasis}</em> : null}
                        </h3>
                        <p>{description}</p>
                      </div>
                    </li>
                  ),
                )}
              </ol>
            </section>
            <section
              hidden={screen !== 'benefits'}
              aria-labelledby="benefits-title"
            >
              <div className={styles.benefits}>
                {benefits.map(({ icon: Icon, title, description }) => (
                  <article key={title}>
                    <Icon size={28} aria-hidden="true" />
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </article>
                ))}
              </div>
              <p className={styles.note}>
                프로젝트별 참여 조건과 진행 방식은 미팅에서 확인합니다.
              </p>
            </section>
            <section hidden={screen !== 'faq'} aria-labelledby="faq-title">
              <div className={styles.faq}>
                {faqs.map(([question, answer], index) => (
                  <div key={question}>
                    <h3>
                      <button
                        type="button"
                        aria-expanded={faqIndex === index}
                        aria-controls={`faq-answer-${String(index)}`}
                        onClick={() => {
                          setFaqIndex(faqIndex === index ? -1 : index)
                        }}
                      >
                        {question}
                        <ChevronDown size={20} aria-hidden="true" />
                      </button>
                    </h3>
                    <p
                      id={`faq-answer-${String(index)}`}
                      hidden={faqIndex !== index}
                    >
                      {answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>
            <section
              hidden={screen !== 'status'}
              aria-labelledby="status-title"
            >
              <div className={styles.receipt} data-empty={!receipt}>
                <h3>
                  <span className={styles.stepDot} aria-hidden="true">
                    {receipt ? <Check size={14} strokeWidth={3} /> : null}
                  </span>
                  {receipt
                    ? '지원서 접수가 완료됐어요.'
                    : '아직 접수한 지원서가 없어요.'}
                </h3>
                {receipt ? (
                  <>
                    <ReceiptNumber id={receipt.id} />
                    <dl>
                      <div>
                        <dt>접수 상태</dt>
                        <dd>접수 완료</dd>
                      </div>
                      <div>
                        <dt>접수일</dt>
                        <dd>
                          {new Date(receipt.receivedAt).toLocaleDateString(
                            'ko-KR',
                          )}
                        </dd>
                      </div>
                    </dl>
                    <p className={styles.note}>
                      영업일 기준 14일 안에 다음 단계 대상자에게 이메일로
                      안내합니다. 심사 결과는 이메일을 확인해 주세요.
                    </p>
                  </>
                ) : (
                  <ol>
                    <li>작품 링크와 만들고 싶은 이야기를 준비해 주세요.</li>
                    <li>지원서를 제출하면 접수 번호가 여기에 표시됩니다.</li>
                  </ol>
                )}
              </div>
            </section>
          </div>
        </section>
      </div>
      <footer className={styles.footer}>
        <span>ILOG · NEW VOICES, NEW WORLDS.</span>
        <a href="mailto:support@ilog.kr">문의 메일</a>
      </footer>
    </main>
  )
}
