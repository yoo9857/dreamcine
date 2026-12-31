'use client'

import {
  ERROR_CODES,
  ReleaseVideoResultSchema,
  type ErrorCode,
  type ReleaseVideoResult,
} from '@aidream/core'
import { useCallback, useEffect, useRef, useState } from 'react'

import {
  isSameFile,
  readSavedSession,
  TRANSCODE_STORAGE_KEY,
  useUpload,
  type UploadApi,
} from '@/src/hooks/use-upload'
import { formatDisclosure } from '@/src/lib/ai-disclosure'
import { readApiError, staticMessageFor } from '@/src/lib/error-messages'

import { readDraft, saveDraft } from './saved-draft'
import { EMPTY_DETAILS, type DetailsDraft, type Visibility } from './types'
import {
  hasSoundTrack,
  openVideo,
  readFrames,
  titleFromFileName,
  withVideoType,
  type VideoFacts,
} from './video-file'

/** `validateProbe` 와 같은 값이다. */
const MIN_LONG_SIDE = 640
const MIN_SHORT_SIDE = 360
const LAST_TOOLS_KEY = 'ilog:last-ai-tools'

function lastTools(): readonly string[] {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(LAST_TOOLS_KEY) ?? '[]',
    )
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

function remember(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // 저장소가 막힌 브라우저에서도 올리기는 된다.
    return
  }
}

function messageOf(code: string | null): string {
  if (code === 'E_PERM_DENIED') {
    return '이 계정은 지금 영상을 올릴 수 없어요. 고객 상담으로 문의해 주세요.'
  }
  if (code === 'E_RATE_LIMITED') {
    return '짧은 시간에 여러 번 올렸어요. 한 시간 안에 다시 올릴 수 있어요.'
  }
  const known = ERROR_CODES.find((item): item is ErrorCode => item === code)
  return staticMessageFor(known ?? 'E_INTERNAL')
}

/** 서버가 변환을 시작한 뒤에야 거절할 것을 고른 자리에서 알려준다. */
function problemOf(
  facts: VideoFacts | undefined,
  maxDurationSec: number,
): string | undefined {
  if (facts === undefined) return undefined
  if (facts.durationSec > maxDurationSec) {
    return `${String(Math.round(maxDurationSec / 60))}분보다 긴 영상은 올릴 수 없어요.`
  }
  if (
    Math.max(facts.width, facts.height) < MIN_LONG_SIDE ||
    Math.min(facts.width, facts.height) < MIN_SHORT_SIDE
  ) {
    return `화면이 너무 작아요. ${String(MIN_LONG_SIDE)}×${String(MIN_SHORT_SIDE)}보다 큰 영상을 골라주세요.`
  }
  return undefined
}

export function sizeLabel(bytes: number): string {
  return `${String(Math.round(bytes / 1024 ** 3))}GB`
}

export interface ReleaseFlow {
  readonly upload: UploadApi
  readonly file: File | null
  readonly source: string | undefined
  readonly portrait: boolean
  readonly frames: readonly string[]
  /** 파일 없이 이어 쓸 때 보여줄 그림. */
  readonly poster: string | null
  readonly previewFailed: boolean
  readonly cover: number
  readonly draft: DetailsDraft
  readonly pickError: string | undefined
  /** 영상이 막힌 이유. 있으면 정보를 다 써도 낼 수 없다. */
  readonly failure: string | undefined
  readonly decision: Visibility | undefined
  readonly released: ReleaseVideoResult | undefined
  readonly releaseError: string | undefined
  readonly choose: (file: File | null | undefined) => boolean
  readonly setCover: (index: number) => void
  readonly setDraft: (patch: Partial<DetailsDraft>) => void
  readonly decide: (visibility: Visibility | undefined) => void
  readonly restart: (seriesId?: string) => void
}

/**
 * 파일을 고르는 순간 전송이 시작되고, 정보는 전송과 나란히 쓴다. 공개를
 * 먼저 눌러 두면 전송이 끝나는 대로 서버에 넘긴다. 그 뒤 변환과 공개는
 * 서버가 하므로 창을 닫아도 된다.
 */
export function useReleaseFlow(
  maxBytes: number,
  maxDurationSec: number,
  /** "다음 화 올리기" 로 왔으면 그 시리즈가 골라져 있다. */
  startSeriesId: string | undefined,
): ReleaseFlow {
  const upload = useUpload()
  const { state } = upload
  const pickRun = useRef(0)
  const sending = useRef(false)

  const [file, setFile] = useState<File | null>(null)
  /** 실제로 보내기 시작한 파일. 바꾼 직후에는 `file` 과 다르다. */
  const [sentFile, setSentFile] = useState<File | null>(null)
  const [source, setSource] = useState<string>()
  const [facts, setFacts] = useState<VideoFacts>()
  const [silent, setSilent] = useState(false)
  const [frames, setFrames] = useState<readonly string[]>([])
  const [poster, setPoster] = useState<string | null>(null)
  const [previewFailed, setPreviewFailed] = useState(false)
  const [cover, setCover] = useState(0)
  const [draft, setDraft] = useState<DetailsDraft>(
    startSeriesId === undefined
      ? EMPTY_DETAILS
      : { ...EMPTY_DETAILS, place: 'SERIES', seriesId: startSeriesId },
  )
  const [pickError, setPickError] = useState<string>()
  /** 공개(또는 비공개 저장)를 눌렀다. 전송이 끝나면 이대로 넘긴다. */
  const [decision, setDecision] = useState<Visibility>()
  const [released, setReleased] = useState<ReleaseVideoResult>()
  const [releaseError, setReleaseError] = useState<string>()

  useEffect(
    () => () => {
      if (source !== undefined) URL.revokeObjectURL(source)
    },
    [source],
  )

  const choose = useCallback(
    (picked: File | null | undefined): boolean => {
      if (picked === null || picked === undefined) return false
      const next = withVideoType(picked)
      if (!next.type.startsWith('video/')) {
        setPickError('MP4, MOV, MKV, WebM 영상만 올릴 수 있어요.')
        return false
      }
      if (next.size > maxBytes) {
        setPickError(`${sizeLabel(maxBytes)}보다 큰 영상은 올릴 수 없어요.`)
        return false
      }
      const run = ++pickRun.current
      setPickError(undefined)
      setPreviewFailed(false)
      setFacts(undefined)
      setFrames([])
      setCover(0)
      setDecision(undefined)
      setSilent(false)
      setFile(next)
      const url = URL.createObjectURL(next)
      setSource(url)
      const kept = readDraft()
      const same = kept?.fileName === next.name && kept.fileSize === next.size
      setDraft((current) => {
        // 화면에 쓴 것이 있으면 그것이 먼저다.
        const from =
          current.title === '' && same
            ? { ...EMPTY_DETAILS, ...kept.draft }
            : current
        return {
          ...from,
          title: from.title === '' ? titleFromFileName(next.name) : from.title,
          tools: from.tools.length === 0 ? lastTools() : from.tools,
        }
      })

      const isCurrent = (): boolean => pickRun.current === run
      // 기다리지 않는다. 화면은 바로 다음 카드로 간다.
      void (async () => {
        const [opened, sound] = await Promise.all([
          openVideo(url).catch(() => null),
          hasSoundTrack(next).catch(() => null),
        ])
        if (!isCurrent()) return
        const seen =
          opened === null
            ? undefined
            : {
                durationSec: opened.duration,
                width: opened.videoWidth,
                height: opened.videoHeight,
              }
        setFacts(seen)
        setSilent(sound === false)
        if (opened === null) setPreviewFailed(true)
        else {
          void readFrames(opened, isCurrent).then(
            (images) => {
              if (isCurrent()) setFrames(images)
            },
            () => undefined,
          )
        }

        // 다른 파일을 올리다 만 기록이 있으면 먼저 지운다. 남겨 두면 새
        // 파일을 그 기록에 이어 붙이려다 실패한다.
        const rejected =
          sound === false || problemOf(seen, maxDurationSec) !== undefined
        const saved = readSavedSession()
        if (rejected || (saved !== null && !isSameFile(saved, next))) {
          await upload.abort()
        }
        // 어차피 안 될 영상은 보내지 않는다.
        if (rejected || !isCurrent()) return
        setSentFile(next)
        await upload.start(next)
      })()
      return true
    },
    [maxBytes, maxDurationSec, upload],
  )

  // 다 올려 두고 나갔다 온 경우다. 파일은 없지만 쓰던 내용은 남아 있다.
  const recovered = file === null && state.assetId !== null
  useEffect(() => {
    if (!recovered) return
    const kept = readDraft()
    if (kept === null) return
    setDraft({ ...EMPTY_DETAILS, ...kept.draft })
    setPoster(kept.poster ?? null)
    if (kept.cover !== null) setFrames([kept.cover])
  }, [recovered])

  const image = frames[cover]
  useEffect(() => {
    if (file === null || released !== undefined) return
    const timer = window.setTimeout(() => {
      saveDraft({
        fileName: file.name,
        fileSize: file.size,
        draft,
        cover: image ?? null,
      })
    }, 400)
    return () => {
      window.clearTimeout(timer)
    }
  }, [draft, file, image, released])

  const problem = silent
    ? '소리가 없는 영상은 올릴 수 없어요.'
    : problemOf(facts, maxDurationSec)
  const release = useCallback(
    async (assetId: string, visibility: Visibility): Promise<void> => {
      if (sending.current) return
      sending.current = true
      setReleaseError(undefined)
      const portrait = facts !== undefined && facts.width < facts.height
      try {
        const response = await fetch('/api/releases', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            assetId,
            title: draft.title.trim(),
            aiDisclosure: formatDisclosure(draft.tools, ''),
            ageRating: draft.ageRating,
            visibility,
            target:
              draft.place === 'SERIES'
                ? { kind: 'SERIES', seriesId: draft.seriesId }
                : draft.place === 'NEW_SERIES'
                  ? { kind: 'NEW_SERIES', title: draft.seriesTitle.trim() }
                  : {
                      kind: 'SINGLE',
                      workType:
                        draft.workType ?? (portrait ? 'SHORT_FORM' : 'FILM'),
                    },
            ...(draft.description.trim() === ''
              ? {}
              : { description: draft.description.trim() }),
            ...(draft.tags.length === 0 ? {} : { tags: draft.tags }),
            ...(draft.language === 'ko'
              ? {}
              : { subtitle: { sourceLanguage: draft.language } }),
            ...(image === undefined ? {} : { cover: image }),
          }),
        })
        const body: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          setReleaseError(
            readApiError(body)?.message ?? staticMessageFor('E_INTERNAL'),
          )
          return
        }
        setReleased(ReleaseVideoResultSchema.parse(body))
        remember(TRANSCODE_STORAGE_KEY, null)
        saveDraft(null)
        remember(LAST_TOOLS_KEY, JSON.stringify(draft.tools))
      } catch {
        setReleaseError(
          '연결이 끊겨 저장하지 못했어요. 쓴 내용은 그대로 있어요.',
        )
      } finally {
        sending.current = false
      }
    },
    [draft, facts, image],
  )

  useEffect(() => {
    if (
      decision === undefined ||
      released !== undefined ||
      releaseError !== undefined ||
      // 영상을 바꾼 직후 누르면 아직 앞 영상의 번호가 남아 있다.
      file !== sentFile ||
      state.assetId === null ||
      state.phase === 'error'
    )
      return
    void release(state.assetId, decision)
  }, [
    decision,
    file,
    release,
    releaseError,
    released,
    sentFile,
    state.assetId,
    state.phase,
  ])

  const restart = (seriesId?: string): void => {
    // 전송 상태를 확실히 비우려면 새로 여는 편이 단순하다.
    remember(TRANSCODE_STORAGE_KEY, null)
    saveDraft(null)
    window.location.assign(
      seriesId === undefined
        ? '/upload'
        : `/upload?series=${encodeURIComponent(seriesId)}`,
    )
  }

  const failure =
    problem ??
    (state.phase === 'error' ? messageOf(state.errorCode) : undefined)

  return {
    upload,
    file,
    source,
    portrait: facts !== undefined && facts.width < facts.height,
    frames,
    poster,
    previewFailed,
    cover,
    draft,
    pickError,
    failure,
    decision,
    released,
    releaseError,
    choose,
    setCover,
    setDraft: (patch) => {
      setDraft((current) => ({ ...current, ...patch }))
    },
    decide: (visibility) => {
      setReleaseError(undefined)
      setDecision(visibility)
    },
    restart,
  }
}
