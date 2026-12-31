import { LIMITS } from '@aidream/core'
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const testUrl = process.env.DATA_INTEGRITY_TEST_DATABASE_URL

describe.skipIf(testUrl === undefined)('PostgreSQL subtitles', () => {
  let repo: typeof import('../index.js')
  let db: (typeof import('../client.js'))['db']
  const start = new Date('2026-12-30T00:00:00Z')
  const later = (seconds: number): Date =>
    new Date(start.getTime() + seconds * 1000)

  beforeAll(async () => {
    // 격리된 DB 만 쓴다. 운영 DATABASE_URL 을 절대 재사용하지 않는다.
    if (
      testUrl === undefined ||
      new URL(testUrl).pathname !== '/ilog_moderation_qa'
    )
      throw new Error('An isolated ilog_moderation_qa database is required')
    process.env.DATABASE_URL = testUrl
    repo = await import('../index.js')
    db = (await import('../client.js')).db
  })
  beforeEach(async () => {
    await db.subtitleJob.deleteMany()
  })
  afterAll(async () => {
    await db.subtitleJob.deleteMany()
    await db.$disconnect()
  })

  async function asset() {
    return db.videoAsset.create({
      data: {
        status: 'READY',
        originalKey: `originals/${randomUUID()}`,
        sizeBytes: 1n,
        durationSec: 60,
        renditions: {
          create: [
            ['720p', 1280, 720, 2800],
            ['360p', 640, 360, 800],
          ].map(([name, width, height, bitrateKbps]) => ({
            name: String(name),
            width: Number(width),
            height: Number(height),
            bitrateKbps: Number(bitrateKbps),
            playlistPath: `${String(name)}/index.m3u8`,
            sizeBytes: 1n,
          })),
        },
      },
    })
  }

  async function work() {
    const handle = 'sub' + randomUUID().replaceAll('-', '')
    const owner = await db.user.create({
      data: {
        handle,
        email: `${handle}@example.test`,
        displayName: handle,
        role: 'CREATOR',
        emailVerified: start,
      },
    })
    const series = await db.series.create({
      data: { ownerId: owner.id, slug: randomUUID(), title: 'QA' },
    })
    const video = await asset()
    const episode = await db.episode.create({
      data: { seriesId: series.id, number: 1, title: '夜', assetId: video.id },
    })
    return { owner, episode, video }
  }

  const request = (episodeId: string, assetId: string, now = start) =>
    repo.requestSubtitleJob({
      episodeId,
      assetId,
      sourceLanguage: 'ja',
      targetLanguage: 'ko',
      now,
    })
  const claim = (now = start) => repo.claimSubtitleJob({ engine: 'qa', now })
  const track = (language: string, text: string, isDefault = false) => ({
    language,
    label: language,
    objectKey: `hls/x/subs/${language}-${randomUUID()}.vtt`,
    isDefault,
    cues: [{ startMs: 0, endMs: 1000, text }],
  })

  it('요청에서 완성까지 이어지고 작성자에게 알린다', async () => {
    const { owner, episode, video } = await work()
    await request(episode.id, video.id)
    await expect(request(episode.id, video.id)).rejects.toMatchObject({
      code: 'E_SUBTITLE_IN_PROGRESS',
    })
    const job = await claim()
    expect(job).toMatchObject({
      assetId: video.id,
      renditionName: '360p',
      durationSec: 60,
      title: '夜',
    })
    if (job === null) throw new Error('unreachable')
    expect(await claim()).toBeNull()
    expect(
      await repo.completeSubtitleJob({
        ...job,
        episodeId: episode.id,
        detectedLanguage: 'ja',
        tracks: [track('ko', '밤', true), track('ja', '夜')],
        now: later(10),
      }),
    ).toBe(true)

    const playback = await repo.findPlaybackEpisode(episode.id)
    expect(playback?.subtitles.map((item) => item.language)).toEqual([
      'ko',
      'ja',
    ])
    expect(playback?.subtitles[0]).not.toHaveProperty('assetId')
    expect((await repo.findEpisodeById(episode.id))?.language).toBe('ja')
    expect(
      (await db.notification.findMany({ where: { userId: owner.id } })).map(
        (item) => item.type,
      ),
    ).toEqual(['SUBTITLE_DONE'])
  })

  it('소식이 끊긴 일감을 다시 내주고 옛 엔진의 결과는 받지 않는다', async () => {
    const { episode, video } = await work()
    await request(episode.id, video.id)
    const first = await claim()
    if (first === null) throw new Error('unreachable')
    expect(await claim(later(LIMITS.SUBTITLE_JOB_LEASE_SEC - 1))).toBeNull()
    const second = await claim(later(LIMITS.SUBTITLE_JOB_LEASE_SEC + 1))
    expect(second?.id).toBe(first.id)
    expect(
      await repo.touchSubtitleJob({ ...first, progress: 50, now: later(400) }),
    ).toBe(false)
    expect(
      await repo.findLeasedSubtitleJob(first.id, first.leaseToken),
    ).toBeNull()
  })

  it('진행 보고가 임대를 늘린다', async () => {
    const { episode, video } = await work()
    await request(episode.id, video.id)
    const job = await claim()
    if (job === null) throw new Error('unreachable')
    expect(
      await repo.touchSubtitleJob({ ...job, progress: 40, now: later(200) }),
    ).toBe(true)
    expect(await claim(later(LIMITS.SUBTITLE_JOB_LEASE_SEC + 1))).toBeNull()
  })

  it('마지막 시도까지 끊기면 실패로 닫고 알린다', async () => {
    const { owner, episode, video } = await work()
    await request(episode.id, video.id)
    const step = LIMITS.SUBTITLE_JOB_LEASE_SEC + 1
    for (let round = 0; round < LIMITS.SUBTITLE_JOB_MAX_ATTEMPTS; round += 1)
      expect(await claim(later(step * round))).not.toBeNull()
    const end = later(step * LIMITS.SUBTITLE_JOB_MAX_ATTEMPTS)
    expect(await claim(end)).toBeNull()
    expect(await repo.expireAbandonedSubtitleJobs(end)).toBe(1)
    expect(await repo.findSubtitleJob(episode.id)).toMatchObject({
      status: 'FAILED',
      errorCode: 'ENGINE_LOST',
    })
    expect(
      await db.notification.count({
        where: { userId: owner.id, type: 'SUBTITLE_FAILED' },
      }),
    ).toBe(1)
  })

  it('재시도할 수 있는 실패는 대기열로, 없는 실패는 바로 닫는다', async () => {
    const { episode, video } = await work()
    await request(episode.id, video.id)
    const first = await claim()
    if (first === null) throw new Error('unreachable')
    const fail = (
      job: { id: string; leaseToken: string },
      errorCode: string,
      retryable: boolean,
    ) => repo.failSubtitleJob({ ...job, errorCode, retryable, now: start })
    expect(await fail(first, 'TRANSLATE', true)).toBe('QUEUED')
    const second = await claim()
    if (second === null) throw new Error('unreachable')
    expect(await fail(second, 'NO_SPEECH', false)).toBe('FAILED')
    expect((await request(episode.id, video.id)).status).toBe('QUEUED')
  })

  it('영상이 교체되면 옛 자막도 옛 일감도 나가지 않는다', async () => {
    const { episode, video } = await work()
    await request(episode.id, video.id)
    const job = await claim()
    if (job === null) throw new Error('unreachable')
    await repo.completeSubtitleJob({
      ...job,
      episodeId: episode.id,
      detectedLanguage: 'ja',
      tracks: [track('ko', '밤', true)],
      now: start,
    })
    await request(episode.id, video.id)
    const replacement = await asset()
    await db.episode.update({
      where: { id: episode.id },
      data: { assetId: replacement.id },
    })
    expect(await claim()).toBeNull()
    expect(
      (await repo.findPlaybackEpisode(episode.id))?.subtitles,
    ).toHaveLength(0)
    expect(
      (await repo.findEpisodeMetaView(episode.id))?.subtitles,
    ).toHaveLength(0)
    // 새 영상으로는 다시 맡길 수 있다.
    expect((await request(episode.id, replacement.id)).assetId).toBe(
      replacement.id,
    )
  })

  it('다시 만들면 옛 원문이 남지 않고, 옛 판으로는 덮어쓰지 못한다', async () => {
    const { episode, video } = await work()
    const make = async (language: string): Promise<void> => {
      await request(episode.id, video.id)
      const job = await claim()
      if (job === null) throw new Error('unreachable')
      await repo.completeSubtitleJob({
        ...job,
        episodeId: episode.id,
        detectedLanguage: language,
        tracks: [track('ko', '밤', true), track(language, 'x')],
        now: start,
      })
    }
    await make('zh')
    await make('ja')
    expect(
      (await repo.listSubtitleTracks(episode.id, video.id)).map(
        (item) => item.language,
      ),
    ).toEqual(['ko', 'ja'])
    const save = (version: number) =>
      repo.saveSubtitleDocument({
        episodeId: episode.id,
        assetId: video.id,
        language: 'ko',
        version,
        objectKey: 'hls/x/subs/ko-edited.vtt',
        cues: [{ startMs: 0, endMs: 900, text: '깊은 밤', check: 'SOUND' }],
        now: start,
      })
    expect(await save(1)).toBeNull()
    expect(await save(2)).toBe(3)
    expect(
      (await repo.findSubtitleDocument(episode.id, video.id, 'ko'))?.cues,
    ).toEqual([{ startMs: 0, endMs: 900, text: '깊은 밤', check: 'SOUND' }])
  })

  it('다시 만들기를 취소해도 있던 자막은 남고, 지우면 그 언어만 사라진다', async () => {
    const { episode, video } = await work()
    await request(episode.id, video.id)
    const job = await claim()
    if (job === null) throw new Error('unreachable')
    await repo.completeSubtitleJob({
      ...job,
      episodeId: episode.id,
      detectedLanguage: 'ja',
      tracks: [track('ko', '밤', true), track('ja', '夜')],
      now: start,
    })
    await request(episode.id, video.id)
    expect(await repo.cancelSubtitleJob(episode.id)).toBe(true)
    expect(await repo.listSubtitleTracks(episode.id, video.id)).toHaveLength(2)
    expect(await repo.deleteSubtitleTrack(episode.id, 'ko')).toBe(true)
    expect(await repo.deleteSubtitleTrack(episode.id, 'ko')).toBe(false)
    expect(await repo.listSubtitleTracks(episode.id, video.id)).toMatchObject([
      { language: 'ja' },
    ])
  })

  const byHand = (
    episodeId: string,
    assetId: string,
    language: string,
    patch: Partial<Parameters<typeof repo.createSubtitleTrack>[0]> = {},
  ) =>
    repo.createSubtitleTrack({
      episodeId,
      assetId,
      language,
      label: language,
      objectKey: `hls/x/subs/${language}-${randomUUID()}.vtt`,
      isPublished: true,
      replace: false,
      cues: [{ startMs: 0, endMs: 1000, text: '손으로' }],
      now: start,
      ...patch,
    })

  it('사람이 넣은 자막은 AI 가 지우지도 바꾸지도 않는다', async () => {
    const { episode, video } = await work()
    await byHand(episode.id, video.id, 'en')
    await request(episode.id, video.id)
    const job = await claim()
    if (job === null) throw new Error('unreachable')
    // 만드는 중인 언어는 손으로 시작할 수 없지만, 원문의 언어는 넣을 수 있다.
    await expect(byHand(episode.id, video.id, 'ko')).rejects.toMatchObject({
      code: 'E_SUBTITLE_IN_PROGRESS',
    })
    await byHand(episode.id, video.id, 'ja')
    await repo.completeSubtitleJob({
      ...job,
      episodeId: episode.id,
      detectedLanguage: 'ja',
      tracks: [track('ko', '밤', true), track('ja', '夜')],
      now: start,
    })
    const text = async (language: string) =>
      (await repo.findSubtitleDocument(episode.id, video.id, language))?.cues[0]
        ?.text
    expect(await Promise.all(['en', 'ja', 'ko'].map(text))).toEqual([
      '손으로',
      '손으로',
      '밤',
    ])
    await byHand(episode.id, video.id, 'ko', { replace: true })
    await expect(request(episode.id, video.id)).rejects.toMatchObject({
      code: 'E_DB_CONFLICT',
    })
  })

  it('같은 언어를 두 번 만들지 않고, 바꿀 때는 판이 올라간다', async () => {
    const { episode, video } = await work()
    expect(await byHand(episode.id, video.id, 'pt-BR')).toBe(true)
    expect(await byHand(episode.id, video.id, 'pt-BR')).toBe(false)
    expect(await byHand(episode.id, video.id, 'pt-BR', { replace: true })).toBe(
      true,
    )
    expect(
      (await repo.findSubtitleDocument(episode.id, video.id, 'pt-BR'))?.version,
    ).toBe(2)
    // 영상을 바꾼 회차에서는 옛 영상의 자막이 자리를 막지 않는다.
    const next = await asset()
    expect(await byHand(episode.id, next.id, 'pt-BR')).toBe(true)
  })

  it('목록은 문장을 세고, 공개하지 않은 자막은 시청자에게 나가지 않는다', async () => {
    const { episode, video } = await work()
    await byHand(episode.id, video.id, 'en', {
      isPublished: false,
      cues: [
        { startMs: 0, endMs: 1000, text: 'Night' },
        { startMs: 1000, endMs: 2000, text: '' },
        { startMs: 2000, endMs: 3000, text: 'Rain', check: 'SOUND' },
      ],
    })
    await byHand(episode.id, video.id, 'fr', { isPublished: false, cues: [] })
    expect(await repo.listSubtitleTracks(episode.id, video.id)).toMatchObject([
      { language: 'en', sentences: 3, blanks: 1, checks: 1 },
      { language: 'fr', sentences: 0, blanks: 0, checks: 0 },
    ])
    const watched = async () =>
      (await repo.findPlaybackEpisode(episode.id))?.subtitles.map(
        (found) => found.language,
      )
    expect(await watched()).toEqual([])
    const place = { episodeId: episode.id, assetId: video.id, language: 'en' }
    expect(
      await repo.setSubtitlePublished({ ...place, isPublished: true }),
    ).toBe(true)
    expect(await watched()).toEqual(['en'])
  })

  it('변환 중에 맡긴 일감은 변환이 끝난 뒤에 나가고, 그동안 남의 차례를 막지 않는다', async () => {
    const early = await work()
    const next = await work()
    const setStatus = (status: 'TRANSCODING' | 'READY') =>
      db.videoAsset.update({ where: { id: early.video.id }, data: { status } })
    await setStatus('TRANSCODING')
    await request(early.episode.id, early.video.id, start)
    await request(next.episode.id, next.video.id, later(5))
    expect((await repo.findSubtitleJob(next.episode.id))?.ahead).toBe(0)
    expect((await claim(later(6)))?.assetId).toBe(next.video.id)
    expect(await claim(later(7))).toBeNull()
    await setStatus('READY')
    expect((await claim(later(8)))?.assetId).toBe(early.video.id)
  })

  it('앞에서 기다리는 수를 센다', async () => {
    const a = await work()
    const b = await work()
    await request(a.episode.id, a.video.id, start)
    await request(b.episode.id, b.video.id, later(5))
    expect((await repo.findSubtitleJob(a.episode.id))?.ahead).toBe(0)
    expect((await repo.findSubtitleJob(b.episode.id))?.ahead).toBe(1)
  })
})
