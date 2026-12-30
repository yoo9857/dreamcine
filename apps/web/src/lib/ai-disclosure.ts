/**
 * 올리기 화면이 바로 고르게 해 주는 도구. 버전은 적지 않는다 — 새 버전이 나올
 * 때마다 목록이 낡는다. 여기 없는 것은 직접 추가한다.
 */
export const AI_TOOL_GROUPS = [
  {
    label: '영상',
    options: [
      'Kling',
      'Veo',
      'Seedance',
      'Runway',
      'Higgsfield',
      'Hailuo',
      'Luma',
      'Pika',
    ],
  },
  {
    label: '이미지',
    options: ['Midjourney', 'Nano Banana', 'GPT Image', 'Seedream', 'Flux'],
  },
  { label: '소리', options: ['ElevenLabs', 'Suno'] },
  { label: '글', options: ['ChatGPT', 'Claude', 'Gemini'] },
] as const

/** 스튜디오의 등록·수정 화면이 쓰는 목록. */
export const AI_TOOLS: readonly string[] = [
  'ChatGPT',
  'Claude',
  'Gemini',
  'Midjourney',
  'Seedance',
  'Higgsfield',
  'Runway',
  'Pika',
  'Kling',
  'ElevenLabs',
  'Suno',
]

/** 도구 이름 하나의 길이와 한 영상에 적는 개수. 합쳐도 500자를 넘지 않는다. */
export const TOOL_NAME_MAX = 30
export const TOOLS_MAX = 12

const TOOLS_PREFIX = '사용 도구: '
const DETAILS_SEPARATOR = '\n제작 설명: '

/** 띄어쓰기와 대소문자만 다른 이름은 같은 도구로 본다. */
export function toolKey(name: string): string {
  return name.toLocaleLowerCase('en-US').replace(/[\s-]+/gu, '')
}

export function readDisclosure(value: string): {
  tools: string[]
  details: string
} {
  if (!value.startsWith(TOOLS_PREFIX)) return { tools: [], details: value }
  const [header = '', ...lines] = value.split('\n')
  const tools = header.slice(TOOLS_PREFIX.length).split(', ').filter(Boolean)
  const remainder = lines.join('\n')
  const details = remainder.startsWith('제작 설명: ')
    ? remainder.slice('제작 설명: '.length)
    : remainder
  const known = tools.every((tool) => AI_TOOLS.includes(tool))
  // 직접 추가한 이름도 도구다. 다만 같은 문구로 시작하는 자유 서술을 잘못
  // 쪼개지 않도록, 다시 합쳤을 때 한 글자도 달라지지 않는 것만 받는다.
  const named =
    tools.every((tool) => tool.length <= TOOL_NAME_MAX) &&
    formatDisclosure(tools, details) === value
  return known || named ? { tools, details } : { tools: [], details: value }
}

/** 직접 적은 도구 이름을 저장할 수 있게 다듬는다. */
export function cleanToolName(text: string): string {
  return text.replace(/\s+/gu, ' ').trim().slice(0, TOOL_NAME_MAX).trim()
}

export function formatDisclosure(
  tools: readonly string[],
  details: string,
): string {
  if (tools.length === 0) return details
  const header = TOOLS_PREFIX + tools.join(', ')
  return details === '' ? header : header + DETAILS_SEPARATOR + details
}

/** 도구를 고른 뒤 설명에 쓸 수 있는 글자를 셀 때 쓴다. */
export function disclosureOverhead(tools: readonly string[]): number {
  return tools.length === 0
    ? 0
    : (TOOLS_PREFIX + tools.join(', ') + DETAILS_SEPARATOR).length
}
