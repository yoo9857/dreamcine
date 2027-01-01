'use client'

import { Check } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type SyntheticEvent,
} from 'react'

import { SUPPORT_MAILTO } from '@/src/content/contact'
import { PrismaHero, WordsPullUp } from '@/components/ui/prisma-hero'

import './creator-fonts.css'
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

/** 안내 화면은 두 줄 제목 하나와 한 줄 설명만 쓴다. 자세한 답은 Q&A 에 접어 둔다. */
const guides = [
  {
    id: 'about',
    menu: '우리들은?',
    title: ['새로운 도구로,', '오래 남을 이야기.'],
    lead: 'AI 영화와 드라마를 만들고 관객과 잇습니다.',
  },
  {
    id: 'process',
    menu: '지원 절차',
    title: ['제출하면', '이렇게 진행돼요.'],
    lead: '다음 단계 대상자에게 영업일 14일 안에 이메일을 드립니다.',
  },
  {
    id: 'benefits',
    menu: '혜택',
    title: ['드림픽소에서', '함께할 기회'],
    lead: '드림픽소와 함께 제작하는 프로젝트는 조건이 다릅니다.\n역할, 비용, 작품의 권리를 시작하기 전에 계약서로 정합니다.',
  },
  {
    id: 'faq',
    menu: 'Q&A',
    title: ['지원 전', '궁금한 점'],
    lead: '',
  },
  {
    id: 'status',
    menu: '접수현황',
    title: ['내 지원서', '접수현황'],
    lead: '이 탭에서 제출한 내역만 보입니다.',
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
  ['누구나', '경력 · 학력 · 국적 제한 없음'],
  ['무엇을', 'AI 영화와 드라마'],
  ['어떻게', '작품 검토 후 온라인 미팅'],
] as const
const applicationProcess = [
  '지원서 접수',
  '작품 검토',
  '온라인 미팅',
  '프로젝트 매칭',
] as const
const benefits = [
  {
    title: '프로젝트 매칭',
    description: '선정되면 맞는 제작 트랙을 제안합니다.',
  },
  {
    title: '작품에 대한 대화',
    description: '온라인 미팅에서 다음 이야기를 나눕니다.',
  },
  {
    title: '다양한 분야의 협업',
    description: '연출부터 사운드까지 함께 만듭니다.',
  },
] as const
const workTerms = [
  [
    '작품의 권리는 그대로 작가님께 남습니다',
    '드림픽소는 작품의 저작권을 넘겨받지 않습니다. 작품을 드림픽소에서 보여주는 데 필요한 저장, 변환, 전송만 허락받습니다.',
  ],
  [
    '유튜브에 올린 작품도 괜찮습니다',
    '다른 곳에 공개한 작품을 올려도 되고, 드림픽소에 올린 뒤 다른 곳에 공개해도 됩니다. 독점 공개는 작가님이 따로 계약한 작품에만 적용합니다.',
  ],
  [
    '지금은 수익 정산이 없습니다',
    '드림픽소는 베타 서비스라 아직 조회수나 광고에 따른 정산금을 드리지 않습니다. 정산을 시작할 때는 배분율과 지급일을 먼저 알리고, 동의한 작품에만 적용합니다.',
  ],
] as const
const applyFaqs = [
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
const workFaqs = [
  [
    '유튜브에 이미 올린 작품도 올릴 수 있나요?',
    '네. 유튜브 영상을 내리지 않아도 됩니다. 다른 곳과 독점 계약을 맺은 작품이라면 그 계약을 먼저 확인해 주세요.',
  ],
  [
    '올린 작품을 내리고 싶으면 어떻게 하나요?',
    '스튜디오에서 언제든 작품을 숨기거나 삭제할 수 있습니다. 따로 독점 계약을 맺은 작품은 계약서에 적힌 기간을 따릅니다.',
  ],
  [
    '드림픽소가 제 작품을 홍보에 쓰나요?',
    '드림픽소 안에서 작품을 소개할 때 제목과 대표 이미지를 씁니다. 드림픽소 밖의 광고나 SNS에 영상을 쓰고 싶을 때는 먼저 여쭤보고 허락을 받습니다.',
  ],
  ['제 작품을 AI 학습에 쓰나요?', '쓰지 않습니다.'],
  [
    'AI로 만든 작품도 저작권이 있나요?',
    '사람이 창작에 기여한 부분이 보호 대상입니다. 시나리오, 편집본, 작업 기록을 보관해 두시길 권합니다. 작품에 쓴 음악, 목소리, 얼굴, 원작은 쓸 권리가 있어야 합니다.',
  ],
] as const
const faqGroups = [
  { label: '지원', items: applyFaqs },
  { label: '작품과 권리', items: workFaqs },
] as const
const steps = [
  {
    title: '어떻게 불러드릴까요?',
    label: '기본 정보',
    description: '',
  },
  {
    title: '드림픽소를 어디서 알게 됐나요?',
    label: '알게 된 경로',
    description: '',
  },
  {
    title: '당신의 작품을 보여주세요.',
    label: '작품 링크',
    description: '링크 하나면 충분해요.',
  },
  {
    title: '당신이 추구하는 장면은?',
    label: '창작 방향·경험',
    description: '',
  },
  {
    title: '가격·공개 방식 설문',
    label: '설문(선택)',
    description: CREATOR_SURVEY_NOTICE,
  },
  {
    title: '마지막으로 확인해 주세요.',
    label: '확인·제출',
    description: '',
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
  return <WordsPullUp text="DREAMFIXO" showAsterisk />
}

/** 제목만 보이는 목록. 누르면 그 아래에 설명이 펼쳐지고, 한 번에 하나만 열린다. */
function FoldedList({
  id,
  items,
}: {
  id: string
  items: readonly (readonly [string, string])[]
}) {
  const [open, setOpen] = useState(-1)
  return (
    <div className={classes(styles.list, styles.folded)}>
      {items.map(([title, body], index) => (
        <div key={title}>
          <h3>
            <button
              type="button"
              aria-expanded={open === index}
              aria-controls={`${id}-${String(index)}`}
              onClick={() => {
                setOpen(open === index ? -1 : index)
              }}
            >
              {title}
            </button>
          </h3>
          <p id={`${id}-${String(index)}`} hidden={open !== index}>
            {body}
          </p>
        </div>
      ))}
    </div>
  )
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
    <div>
      <dt>접수 번호</dt>
      <dd className={styles.code}>
        <code>{id}</code>
        <button
          type="button"
          className={styles.textButton}
          onClick={() => {
            void copy()
          }}
        >
          {copyState === 'copied' ? '복사됨' : '복사'}
        </button>
        <p aria-live="polite" data-state={copyState}>
          {copyState === 'copied'
            ? '접수 번호를 복사했어요.'
            : copyState === 'failed'
              ? '복사하지 못했어요. 번호를 직접 선택해 복사해 주세요.'
              : ''}
        </p>
      </dd>
    </div>
  )
}

export function CreatorApplicationExperience() {
  const [screen, setScreen] = useState<Screen>('top')
  const [ready, setReady] = useState(false)
  const [step, setStep] = useState(0)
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
  const [faqGroup, setFaqGroup] = useState(0)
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
  function findErrors(form: HTMLFormElement, all = false) {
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
      errors.pitch = '앞뒤 공백을 제외하고 40자 이상 적어주세요.'
    if ((all || step === reviewStep) && !body.privacyConsent)
      errors.privacyConsent = '개인정보 수집·이용에 동의해 주세요.'
    return errors
  }
  /** 오류가 떠 있는 칸을 바르게 고치면 다음 버튼을 누르기 전에 오류를 지운다. */
  function clearFixedError(event: SyntheticEvent<HTMLFormElement>) {
    const { name } = event.target as HTMLInputElement
    if (!fieldErrors[name] || findErrors(event.currentTarget)[name]) return
    setFieldErrors(({ [name]: _fixed, ...rest }) => rest)
  }
  function validate(form: HTMLFormElement, all = false) {
    const errors = findErrors(form, all)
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
  const applyLink = (label: string) => (
    <a
      href="#apply"
      className={styles.primaryButton}
      onClick={(event) => {
        navigate(event, 'apply')
      }}
    >
      {label}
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
        headline="누구나 만드는 AI 영화와 드라마."
        description="로그인 없이, 작품 링크 하나로 지원하세요."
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
          aria-label="드림픽소 홈"
        >
          {/* 첫 화면은 큰 워드마크가 있어 위에는 이름표만 둔다. */}
          {screen === 'top' ? '크리에이터 상시 모집' : <Wordmark />}
        </a>
        {applying ? (
          <div className={styles.notch}>
            <p className={styles.barLabel}>크리에이터 지원서</p>
          </div>
        ) : null}
        {applying ? (
          <a
            href="#top"
            className={styles.textButton}
            onClick={(event) => {
              navigate(event, 'top')
            }}
          >
            <span className={styles.wideOnly}>안내로 돌아가기</span>
            <span className={styles.compactOnly}>닫기</span>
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
              className={styles.menuApply}
              onClick={(event) => {
                navigate(event, 'apply')
              }}
            >
              지원하기
            </a>
          </div>
        )}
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
            <h1 id="creator-call-title">
              누구나 만드는 <span>AI 영화와 드라마.</span>
            </h1>
            <p className={styles.lead}>
              {
                '작품의 권리는 그대로 작가님께 남습니다.\n로그인 없이, 작품 링크 하나로 지원하세요.'
              }
            </p>
            <div className={styles.dock}>
              <a
                href="#apply"
                className={styles.primaryButton}
                onClick={(event) => {
                  navigate(event, 'apply')
                }}
              >
                지원서 작성하기
              </a>
            </div>
          </div>
        </div>

        <section
          className={styles.application}
          hidden={!applying}
          aria-label="크리에이터 지원서"
        >
          {submitted ? (
            <div
              className={styles.success}
              id="apply"
              ref={successRef}
              role="status"
              tabIndex={-1}
            >
              <div>
                <h2>지원서가 접수됐어요.</h2>
                <p className={styles.lead}>
                  다음 단계 대상자에게 영업일 14일 안에 이메일을 드립니다.
                </p>
                <dl className={classes(styles.list, styles.records)}>
                  <ReceiptNumber id={submitState.id} />
                </dl>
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
                    className={styles.textButton}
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
              onInput={clearFixedError}
              onSubmit={(event) => {
                void submit(event)
              }}
              aria-labelledby="form-step-title"
              aria-busy={submitting}
            >
              <div data-step={step}>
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
                  {stage.description ? (
                    <p id="form-step-description">{stage.description}</p>
                  ) : null}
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
                      비공개 링크는 열람 권한을 열어 주세요.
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
                            {question.multiple ? <small>여러 개</small> : null}
                          </p>
                          <div className={styles.chips}>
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
                      <dl className={classes(styles.list, styles.review)}>
                        <div>
                          <dt>지원자</dt>
                          <dd>
                            <span title={review.email}>
                              {review.displayName} · {review.email}
                            </span>
                            <button
                              type="button"
                              className={styles.textButton}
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
                              className={styles.textButton}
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
                              className={styles.textButton}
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
                              className={styles.textButton}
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
                              className={styles.textButton}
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
                    <div>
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
                        위 정보는 지원 검토와 연락, 유입 경로 통계에, 설문
                        답변은 서비스 설계와 통계에 사용하고 마지막 제출일부터
                        1년 동안 보관합니다. 동의하지 않을 수 있지만, 그 경우
                        지원서를 낼 수 없습니다.{' '}
                        <a href="/privacy" target="_blank" rel="noopener">
                          처리방침 보기
                        </a>
                      </p>
                      {errorFor('privacyConsent')}
                      {submitState.status === 'error' ? (
                        <p className={styles.fieldError} role="alert">
                          {submitState.message}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </fieldset>
              </div>
              <div className={classes(styles.formActions, styles.dock)}>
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
                </button>
                {step > 0 ? (
                  <button
                    className={styles.textButton}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setStep(step - 1)
                    }}
                  >
                    이전
                  </button>
                ) : null}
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
            {guides.map(({ id, title: [first, second], lead }) => (
              <div
                key={id}
                className={styles.guideIntro}
                hidden={screen !== id}
              >
                <h2 id={`${id}-title`}>
                  {first} <span>{second}</span>
                </h2>
                {lead ? <p className={styles.lead}>{lead}</p> : null}
              </div>
            ))}
            <div className={styles.dock}>{applyLink('지원서 작성하기')}</div>
          </div>
          <div className={styles.guideBody}>
            <section hidden={screen !== 'about'} aria-labelledby="about-title">
              <dl className={styles.list}>
                {aboutFacts.map(([term, detail]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{detail}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section
              hidden={screen !== 'process'}
              aria-labelledby="process-title"
            >
              <ol className={classes(styles.list, styles.numbered)}>
                {applicationProcess.map((title, index) => (
                  <li key={title}>
                    <span aria-hidden="true">{`0${String(index + 1)}`}</span>
                    <h3>{title}</h3>
                  </li>
                ))}
              </ol>
            </section>
            <section
              hidden={screen !== 'benefits'}
              aria-labelledby="benefits-title"
            >
              <ul className={styles.list}>
                {benefits.map(({ title, description }) => (
                  <li key={title}>
                    <strong>{title}</strong>
                    <span>{description}</span>
                  </li>
                ))}
              </ul>
              <h3 className={styles.listTitle}>올리기 전에 알아둘 세 가지</h3>
              <FoldedList id="work-terms" items={workTerms} />
            </section>
            <section hidden={screen !== 'faq'} aria-labelledby="faq-title">
              <div
                className={styles.groups}
                role="group"
                aria-label="질문 묶음"
              >
                {faqGroups.map(({ label }, index) => (
                  <button
                    key={label}
                    type="button"
                    className={styles.textButton}
                    aria-pressed={faqGroup === index}
                    onClick={() => {
                      setFaqGroup(index)
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {faqGroups.map(({ label, items }, index) => (
                <div key={label} hidden={faqGroup !== index}>
                  <FoldedList id={`faq-${String(index)}`} items={items} />
                </div>
              ))}
            </section>
            <section
              hidden={screen !== 'status'}
              aria-labelledby="status-title"
            >
              {receipt ? (
                <dl className={classes(styles.list, styles.records)}>
                  <ReceiptNumber id={receipt.id} />
                  <div>
                    <dt>접수 상태</dt>
                    <dd>접수 완료</dd>
                  </div>
                  <div>
                    <dt>접수일</dt>
                    <dd>
                      {new Date(receipt.receivedAt).toLocaleDateString('ko-KR')}
                    </dd>
                  </div>
                  <div>
                    <dt>다음 안내</dt>
                    <dd>대상자에게 영업일 14일 안에 이메일</dd>
                  </div>
                </dl>
              ) : (
                <div className={styles.list}>
                  <strong>아직 접수한 지원서가 없어요.</strong>
                </div>
              )}
            </section>
          </div>
        </section>
      </div>
      <footer className={styles.footer}>
        <a href={SUPPORT_MAILTO}>문의 메일</a>
      </footer>
    </main>
  )
}
