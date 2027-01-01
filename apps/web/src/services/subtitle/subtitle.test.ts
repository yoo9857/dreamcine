import { AppError } from '@aidream/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RouteSession } from '@/src/auth/types'

const db = vi.hoisted(() => ({
  findSubtitleEpisode: vi.fn(),
  requestSubtitleJob: vi.fn(),
  cancelSubtitleJob: vi.fn(),
  createSubtitleTrack: vi.fn(),
  deleteSubtitleTrack: vi.fn(),
  setSubtitlePublished: vi.fn(),
  setSpokenLanguage: vi.fn(),
  findSubtitleDocument: vi.fn(),
  saveSubtitleDocument: vi.fn(),
  claimSubtitleJob: vi.fn(),
  expireAbandonedSubtitleJobs: vi.fn(),
  findLeasedSubtitleJob: vi.fn(),
  touchSubtitleJob: vi.fn(),
  completeSubtitleJob: vi.fn(),
  failSubtitleJob: vi.fn(),
}))
const putObject = vi.hoisted(() => vi.fn())
const redis = vi.hoisted(() => ({ set: vi.fn(), get: vi.fn() }))

vi.mock('@aidream/db', () => db)
vi.mock('@aidream/storage', async () => ({
  ...(await vi.importActual<typeof import('@aidream/storage')>(
    '@aidream/storage',
  )),
  putObject,
}))
vi.mock('@/src/lib/redis', () => ({ getRedis: () => redis }))

const { requestSubtitle } = await import('./request-subtitle')
const { createSubtitle, publishSubtitle, removeSubtitle, saveSubtitle } =
  await import('./subtitle-document')
const {
  abandonSubtitleJob,
  assertSubtitleEngine,
  claimNextSubtitleJob,
  finishSubtitleJob,
  reportSubtitleProgress,
} = await import('./subtitle-engine')

const SESSION = {
  userId: 'creator_1',
  user: {
    id: 'creator_1',
    handle: 'creator',
    email: 'creator@example.com',
    displayName: '작가',
    role: 'CREATOR',
    status: 'ACTIVE',
    emailVerified: true,
    tier: 'BRONZE',
    isVerified: false,
  },
  expiresAt: new Date('2027-01-01T00:00:00.000Z'),
} satisfies RouteSession
const EPISODE = {
  id: 'episode_1',
  ownerId: 'creator_1',
  language: 'ja',
  asset: { id: 'asset_1', status: 'READY', durationSec: 10 },
}
const TOKEN = 'engine-token-with-at-least-32-characters'
const cue = (startMs: number, endMs: number, text = '문장') => ({
  startMs,
  endMs,
  text,
})
const engineRequest = (authorization?: string): Request =>
  new Request('https://dreamfixo.com/api/subtitle-engine/claim', {
    method: 'POST',
    ...(authorization === undefined ? {} : { headers: { authorization } }),
  })

beforeEach(() => {
  for (const mock of [...Object.values(db), ...Object.values(redis), putObject])
    mock.mockReset()
  process.env.SUBTITLE_ENGINE_TOKEN = TOKEN
  process.env.CDN_BASE_URL = 'https://cdn.example.com'
  process.env.NEXT_PUBLIC_CDN_BASE_URL = 'https://cdn.example.com'
  db.findSubtitleEpisode.mockResolvedValue(EPISODE)
  putObject.mockResolvedValue({ etag: 'x' })
})

describe('requestSubtitle', () => {
  it('자기 작품만 맡길 수 있다', async () => {
    db.findSubtitleEpisode.mockResolvedValue({ ...EPISODE, ownerId: 'other' })
    await expect(
      requestSubtitle(SESSION, 'episode_1', { sourceLanguage: 'ja' }),
    ).rejects.toMatchObject({ code: 'E_PERM_NOT_OWNER' })
    expect(db.requestSubtitleJob).not.toHaveBeenCalled()
  })

  it('변환이 끝나지 않은 영상은 맡길 수 없다', async () => {
    db.findSubtitleEpisode.mockResolvedValue({
      ...EPISODE,
      asset: { id: 'asset_1', status: 'TRANSCODING', durationSec: null },
    })
    await expect(
      requestSubtitle(SESSION, 'episode_1', { sourceLanguage: 'ja' }),
    ).rejects.toMatchObject({ code: 'E_ASSET_NOT_READY' })
  })

  it('고른 언어로 한국어 자막을 맡긴다', async () => {
    await requestSubtitle(SESSION, 'episode_1', { sourceLanguage: 'ja' })
    expect(db.requestSubtitleJob).toHaveBeenCalledWith(
      expect.objectContaining({
        episodeId: 'episode_1',
        assetId: 'asset_1',
        sourceLanguage: 'ja',
        targetLanguage: 'ko',
      }),
    )
  })
})

function refusal(authorization?: string): string | null {
  try {
    assertSubtitleEngine(engineRequest(authorization))
    return null
  } catch (error) {
    if (error instanceof AppError) return error.code
    throw error
  }
}

describe('assertSubtitleEngine', () => {
  it('맞는 비밀만 통과시킨다', () => {
    expect(refusal(`Bearer ${TOKEN}`)).toBeNull()
    for (const wrong of [undefined, 'Bearer ', TOKEN, `Bearer ${TOKEN}x`])
      expect(refusal(wrong)).toBe('E_PERM_DENIED')
  })

  it.each([undefined, '', 'short'])(
    '비밀을 설정하지 않은 서버는 아무도 들이지 않는다 (%s)',
    (secret) => {
      if (secret === undefined) delete process.env.SUBTITLE_ENGINE_TOKEN
      else process.env.SUBTITLE_ENGINE_TOKEN = secret
      expect(refusal(`Bearer ${secret ?? ''}`)).toBe('E_PERM_DENIED')
    },
  )
})

describe('claimNextSubtitleJob', () => {
  it('가장 가벼운 재생 주소를 건네고, Redis 가 없어도 일은 내준다', async () => {
    redis.set.mockRejectedValue(new Error('redis down'))
    db.claimSubtitleJob.mockResolvedValue({
      id: 'job_1',
      leaseToken: 'lease',
      assetId: 'asset_1',
      sourceLanguage: 'ja',
      targetLanguage: 'ko',
      title: '夜',
      description: null,
      durationSec: 10,
      renditionName: '360p',
    })
    const { job } = await claimNextSubtitleJob({ engine: 'pc' })
    expect(job?.mediaUrl).toBe(
      'https://cdn.example.com/hls/asset_1/360p/index.m3u8',
    )
    expect(job).not.toHaveProperty('assetId')
  })
})

describe('finishSubtitleJob', () => {
  const result = (detectedLanguage: string, text = '밤이다') => ({
    leaseToken: 'lease',
    detectedLanguage,
    cues: [{ startMs: 0, endMs: 1000, text, sourceText: '夜だ' }],
  })
  beforeEach(() => {
    db.findLeasedSubtitleJob.mockResolvedValue({
      id: 'job_1',
      episodeId: 'episode_1',
      assetId: 'asset_1',
      targetLanguage: 'ko',
      durationSec: 10,
    })
    db.completeSubtitleJob.mockResolvedValue(true)
  })

  it('확인할 문장 표시는 번역에만 남고 시청자가 받는 파일에는 없다', async () => {
    const [first] = result('ja').cues
    await finishSubtitleJob('job_1', {
      ...result('ja'),
      cues: first === undefined ? [] : [{ ...first, check: 'SOUND' }],
    })
    const saved = db.completeSubtitleJob.mock.calls[0]?.[0] as {
      tracks: { cues: { check?: string }[] }[]
    }
    expect(saved.tracks.map((track) => track.cues[0]?.check)).toEqual([
      'SOUND',
      undefined,
    ])
    expect(JSON.stringify(putObject.mock.calls)).not.toContain('SOUND')
  })

  it('한국어를 기본으로, 원문을 함께 저장한다', async () => {
    await finishSubtitleJob('job_1', result('ja'))
    const saved = db.completeSubtitleJob.mock.calls[0]?.[0] as {
      tracks: { language: string; label: string; isDefault: boolean }[]
    }
    expect(
      saved.tracks.map(({ language, label, isDefault }) => ({
        language,
        label,
        isDefault,
      })),
    ).toEqual([
      { language: 'ko', label: '한국어', isDefault: true },
      { language: 'ja', label: '일본어 (원문)', isDefault: false },
    ])
    const upload = putObject.mock.calls[0]?.[0] as { key: string; body: Buffer }
    expect(upload.key).toMatch(/^hls\/asset_1\/subs\/ko-[\w-]+\.vtt$/u)
    expect(upload.body.toString('utf8')).toContain('밤이다')
  })

  it('감지해 보니 한국어 영상이면 원문을 겹쳐 만들지 않고 꺼 둔다', async () => {
    await finishSubtitleJob('job_1', result('ko'))
    const saved = db.completeSubtitleJob.mock.calls[0]?.[0] as {
      tracks: { language: string; isDefault: boolean }[]
    }
    expect(saved.tracks).toHaveLength(1)
    expect(saved.tracks[0]).toMatchObject({ language: 'ko', isDefault: false })
  })

  it('번역이 비었으면 완성으로 받지 않는다', async () => {
    await expect(
      finishSubtitleJob('job_1', result('ja', '')),
    ).rejects.toMatchObject({ code: 'E_VALIDATION' })
    expect(putObject).not.toHaveBeenCalled()
  })

  it('회수된 일감의 늦은 결과는 버린다', async () => {
    db.findLeasedSubtitleJob.mockResolvedValue(null)
    await expect(
      finishSubtitleJob('job_1', result('ja')),
    ).rejects.toMatchObject({ code: 'E_SUBTITLE_NOT_FOUND' })
  })
})

describe('진행 보고와 실패', () => {
  it('취소된 일감이면 엔진에게 멈추라고 답한다', async () => {
    db.touchSubtitleJob.mockResolvedValue(false)
    await expect(
      reportSubtitleProgress('job_1', { leaseToken: 'lease', progress: 10 }),
    ).rejects.toMatchObject({ code: 'E_SUBTITLE_NOT_FOUND' })
  })

  it.each([
    ['NO_SPEECH', false],
    ['TRANSLATE', true],
  ] as const)('%s 의 재시도 여부', async (reason, retryable) => {
    db.failSubtitleJob.mockResolvedValue('FAILED')
    await abandonSubtitleJob('job_1', { leaseToken: 'lease', reason })
    expect(db.failSubtitleJob).toHaveBeenCalledWith(
      expect.objectContaining({ errorCode: reason, retryable }),
    )
  })
})

describe('saveSubtitle', () => {
  beforeEach(() => {
    db.findSubtitleDocument.mockResolvedValue({
      language: 'ko',
      label: '한국어',
      version: 2,
      cues: [],
    })
    db.saveSubtitleDocument.mockResolvedValue(3)
  })

  it('새 파일로 올리고 판을 올린다', async () => {
    await expect(
      saveSubtitle(SESSION, 'episode_1', 'ko', {
        version: 2,
        cues: [cue(0, 1000)],
      }),
    ).resolves.toMatchObject({ version: 3 })
    expect(putObject).toHaveBeenCalledOnce()
  })

  it('영상 밖의 문장을 말없이 버리지 않고 거절한다', async () => {
    await expect(
      saveSubtitle(SESSION, 'episode_1', 'ko', {
        version: 2,
        cues: [cue(0, 1000), cue(20_000, 21_000)],
      }),
    ).rejects.toMatchObject({ code: 'E_VALIDATION' })
    expect(putObject).not.toHaveBeenCalled()
  })

  it('그 사이 바뀐 자막은 덮어쓰지 않는다', async () => {
    await expect(
      saveSubtitle(SESSION, 'episode_1', 'ko', {
        version: 1,
        cues: [cue(0, 1000)],
      }),
    ).rejects.toMatchObject({ code: 'E_DB_CONFLICT' })
  })

  it('쓰지 않은 문장은 저장하되 시청자의 파일에는 넣지 않는다', async () => {
    await saveSubtitle(SESSION, 'episode_1', 'ko', {
      version: 2,
      cues: [cue(0, 1000, ''), cue(2000, 3000, '둘')],
    })
    expect(db.saveSubtitleDocument.mock.calls[0]?.[0]).toMatchObject({
      cues: [{ text: '' }, { text: '둘' }],
    })
    const { body } = putObject.mock.calls[0]?.[0] as { body: Buffer }
    expect(body.toString('utf8').match(/-->/gu)).toHaveLength(1)
  })

  it('공개한 자막은 텅 비울 수 없다', async () => {
    db.findSubtitleDocument.mockResolvedValue({
      version: 2,
      isPublished: true,
      cues: [],
    })
    await expect(
      saveSubtitle(SESSION, 'episode_1', 'ko', { version: 2, cues: [] }),
    ).rejects.toMatchObject({ code: 'E_VALIDATION' })
  })
})

describe('직접 넣는 자막', () => {
  const SOURCE = {
    language: 'ja',
    label: '日本語',
    version: 1,
    isPublished: true,
    cues: [{ ...cue(0, 1000, '夜'), check: 'SOUND' }],
  }
  beforeEach(() => {
    db.createSubtitleTrack.mockResolvedValue(true)
    db.findSubtitleDocument.mockResolvedValue(SOURCE)
  })

  it('파일로 올린 자막은 그 나라 이름으로 바로 공개한다', async () => {
    await createSubtitle(SESSION, 'episode_1', 'ja', { cues: [cue(0, 1000)] })
    expect(db.createSubtitleTrack.mock.calls[0]?.[0]).toMatchObject({
      language: 'ja',
      label: '日本語',
      isPublished: true,
      replace: false,
    })
  })

  it('시각만 빌려 오고 글과 확인 표시는 가져오지 않으며, 공개하지 않는다', async () => {
    await createSubtitle(SESSION, 'episode_1', 'en', { timingFrom: 'ja' })
    expect(db.createSubtitleTrack.mock.calls[0]?.[0]).toMatchObject({
      isPublished: false,
      cues: [{ startMs: 0, endMs: 1000, text: '' }],
    })
  })

  it.each([
    ['목록에 없는 언어', 'xx', { cues: [cue(0, 1000)] }],
    ['빈 문장뿐인 파일', 'en', { cues: [cue(0, 1000, '')] }],
    ['겹치는 문장', 'en', { cues: [cue(0, 1000), cue(9_990, 12_000)] }],
  ])('%s은 받지 않는다', async (_name, language, input) => {
    await expect(
      createSubtitle(SESSION, 'episode_1', language, input),
    ).rejects.toMatchObject({ code: 'E_VALIDATION' })
    expect(db.createSubtitleTrack).not.toHaveBeenCalled()
  })

  it('이미 있는 언어면 알린다', async () => {
    db.createSubtitleTrack.mockResolvedValue(false)
    await expect(
      createSubtitle(SESSION, 'episode_1', 'ja', { cues: [cue(0, 1000)] }),
    ).rejects.toMatchObject({ code: 'E_DB_CONFLICT' })
  })

  it('쓴 문장이 없으면 공개하지 않고, 숨기기는 언제나 된다', async () => {
    db.findSubtitleDocument.mockResolvedValue({
      ...SOURCE,
      cues: [cue(0, 1000, '')],
    })
    await expect(
      publishSubtitle(SESSION, 'episode_1', 'ja', true),
    ).rejects.toMatchObject({ code: 'E_VALIDATION' })
    await publishSubtitle(SESSION, 'episode_1', 'ja', false)
    expect(db.setSubtitlePublished).toHaveBeenCalledOnce()
  })

  it('남의 작품에는 넣지도 지우지도 못한다', async () => {
    db.findSubtitleEpisode.mockResolvedValue({ ...EPISODE, ownerId: 'other' })
    await expect(
      createSubtitle(SESSION, 'episode_1', 'en', {}),
    ).rejects.toMatchObject({ code: 'E_PERM_NOT_OWNER' })
    await expect(
      removeSubtitle(SESSION, 'episode_1', 'en'),
    ).rejects.toMatchObject({ code: 'E_PERM_NOT_OWNER' })
    expect(db.deleteSubtitleTrack).not.toHaveBeenCalled()
  })
})
