'use client'

import {
  cuesToSrt,
  SUBTITLE_TARGET_LANGUAGE,
  SubtitleDocumentSchema,
  subtitleLanguageLabel,
  type StudioSubtitleTrack,
  type SubtitleCue,
  type SubtitleDocument,
} from '@aidream/core'
import { Button, DropdownMenu, IconButton } from '@aidream/ui'
import {
  Columns2,
  EllipsisVertical,
  Plus,
  Redo2,
  RefreshCw,
  Undo2,
} from 'lucide-react'
import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { HlsPlayer } from '@/src/components/player/HlsPlayer'
import { isEditable } from '@/src/hooks/use-player'
import { readApiError } from '@/src/lib/error-messages'

import { bringIntoView } from './row-scroll'
import {
  countWord,
  draftProblems,
  insertCue,
  isBlank,
  joinNext,
  needsCheck,
  nextWaiting,
  NO_ROOM_TEXT,
  replaceWord,
  sortDraft,
  splitCue,
  toDraft,
  type CueTime,
  type DraftCue,
} from './subtitle-draft'
import { downloadText } from './subtitle-file'
import { keepKey, readKept } from './subtitle-keep'
import { besideKey, sideLanguage } from './subtitle-place'
import { SubtitleFrame } from './SubtitleFrame'
import { trackMenu, type SubtitleHomeActions } from './SubtitleHome'
import { SubtitleReplace } from './SubtitleReplace'
import type { SubtitleRowActions } from './SubtitleRow'
import { SubtitleRows } from './SubtitleRows'
import { SubtitleTimeline } from './SubtitleTimeline'
import { useClipPlayer } from './use-clip-player'
import { useEditorKeys } from './use-editor-keys'
import { useSoundWave } from './use-sound-wave'
import { useSubtitleDraft } from './use-subtitle-draft'

export interface SubtitleMedia {
  readonly masterUrl: string
  readonly posterUrl: string
  readonly durationSec: number
}

interface Notice {
  readonly tone: 'ok' | 'error'
  readonly text: string
}

/** 목록을 손으로 넘긴 뒤 이만큼은 재생 위치로 끌고 가지 않는다. */
const FOLLOW_PAUSE_MS = 4000
/** 손으로 영상을 넘기는 동안에는 목록도 함께 넘어간다. */
const SCRUB_FOLLOW_MS = 600
const SKELETON_ROWS = [0, 1, 2, 3, 4, 5, 6]

const NO_CUES: readonly DraftCue[] = []

const noop = (): void => undefined

async function readDocument(url: string): Promise<SubtitleDocument> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('subtitle-unavailable')
  return SubtitleDocumentSchema.parse(await response.json())
}

/** 옆에 볼 자막은 없어도 고칠 수 있다. 읽지 못하면 비워 둔다. */
async function readSide(
  base: string,
  language: string | null,
): Promise<readonly SubtitleCue[]> {
  if (language === null) return []
  return readDocument(base + language).then(
    (document) => document.cues,
    () => [],
  )
}

export function SubtitleEditor({
  title,
  backHref,
  onBack,
  episodeId,
  media,
  track,
  tracks,
  spokenLanguage,
  busy,
  warning,
  asking,
  actions: outer,
  onSaved,
  onRemake,
}: {
  readonly title: string
  readonly backHref: string
  readonly onBack: () => void
  readonly episodeId: string
  readonly media: SubtitleMedia
  readonly track: StudioSubtitleTrack
  /** 이 영상의 자막 전부. 하나를 골라 옆에 놓고 본다. */
  readonly tracks: readonly StudioSubtitleTrack[]
  readonly spokenLanguage: string
  readonly busy: boolean
  /** 편집 밖에서 생긴 문제. */
  readonly warning: string | null
  /** 되묻는 창. 틀 안에 있어야 글꼴과 색을 물려받는다. */
  readonly asking: ReactNode
  readonly actions: Pick<SubtitleHomeActions, 'onPublish' | 'onDelete'>
  readonly onSaved: () => void
  readonly onRemake: () => void
}): ReactNode {
  const { language } = track
  const key = keepKey(episodeId, language)
  const [side, setSide] = useState(() =>
    sideLanguage(
      tracks,
      language,
      spokenLanguage,
      typeof localStorage === 'undefined'
        ? null
        : localStorage.getItem(besideKey(episodeId, language)),
    ),
  )
  const firstSide = useRef(side)
  const [version, setVersion] = useState(0)
  const [{ cues, saved, past, future }, dispatch] = useSubtitleDraft(
    key,
    version,
  )
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [panel, setPanel] = useState<'names' | 'side' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [video, setVideo] = useState<HTMLVideoElement | null>(null)
  const clip = useClipPlayer()
  const wave = useSoundWave(media.durationSec)
  const list = useRef<HTMLDivElement>(null)
  const latest = useRef<readonly DraftCue[]>([])
  const positionMs = useRef(0)
  const touchedListAt = useRef(0)
  const scrubbedAt = useRef(0)
  const typing = useRef(false)
  const nextId = useRef(0)
  latest.current = cues ?? []
  const { attach } = clip
  const onVideo = useCallback(
    (next: HTMLVideoElement | null): void => {
      attach(next)
      setVideo(next)
    },
    [attach],
  )
  const dirty = cues !== saved
  const durationMs = media.durationSec * 1000
  const base = `/api/episodes/${encodeURIComponent(episodeId)}/subtitles/`

  const load = useCallback(async (): Promise<void> => {
    try {
      const [document, source] = await Promise.all([
        readDocument(base + language),
        readSide(base, firstSide.current),
      ])
      const kept = readKept(key, document.version)
      setVersion(document.version)
      dispatch({
        type: 'open',
        saved: toDraft(document.cues, source),
        kept: kept === null ? null : toDraft(kept, source),
      })
      if (kept !== null)
        setNotice({
          tone: 'ok',
          text: '지난번 수정을 되살렸습니다.',
        })
    } catch {
      setNotice({
        tone: 'error',
        text: '자막을 불러오지 못했습니다. 새로고침해 주세요.',
      })
    }
  }, [base, dispatch, key, language])

  useEffect(() => {
    void load()
  }, [load])

  const touchList = useCallback((): void => {
    touchedListAt.current = Date.now()
  }, [])
  const locate = useCallback((ms: number): void => {
    positionMs.current = ms
    setPlayingId(
      latest.current.find((cue) => ms >= cue.startMs && ms < cue.endMs)?.id ??
        null,
    )
  }, [])
  const onProgress = useCallback(
    (positionSec: number): void => {
      locate(positionSec * 1000)
    },
    [locate],
  )
  const onScrub = useCallback(
    (ms: number): void => {
      scrubbedAt.current = Date.now()
      locate(ms)
    },
    [locate],
  )

  const actions = useMemo<SubtitleRowActions>(() => {
    const find = (id: string): DraftCue | undefined =>
      latest.current.find((cue) => cue.id === id)
    const listen = (cue: DraftCue): void => {
      clip.play(cue.startMs, cue.endMs)
      // 멈춘 영상은 위치를 늦게 알려 준다. 목록은 먼저 옮겨 간다.
      locate(cue.startMs)
    }
    const visit = (cue: DraftCue): void => {
      setOpenId(cue.id)
      listen(cue)
    }
    return {
      onOpen: (id) => {
        const cue = find(id)
        if (cue === undefined) return
        setOpenId(id)
        clip.show(cue.startMs)
        locate(cue.startMs)
      },
      onClose: () => {
        setOpenId(null)
      },
      onReturn: (id) => {
        const cue = find(id)
        const ms = positionMs.current
        if (cue !== undefined && (ms < cue.startMs || ms > cue.endMs)) {
          clip.show(cue.startMs)
          locate(cue.startMs)
        }
      },
      onPlay: (id) => {
        const cue = find(id)
        if (cue !== undefined) listen(cue)
      },
      onNext: (id) => {
        const index = latest.current.findIndex((cue) => cue.id === id)
        const next = latest.current[index + 1]
        if (next !== undefined) visit(next)
      },
      onKeep: (id) => {
        dispatch({ type: 'edit', id, patch: { check: undefined } })
        const next = nextWaiting(
          latest.current.filter((cue) => cue.id !== id),
          find(id)?.startMs ?? 0,
          needsCheck,
        )
        if (next !== null) visit(next)
        setNotice(
          next === null
            ? { tone: 'ok', text: '확인할 문장을 모두 봤습니다.' }
            : null,
        )
      },
      onSplit: (id, caret) => {
        nextId.current += 1
        const next = splitCue(
          latest.current,
          id,
          caret,
          `new-${String(nextId.current)}`,
          language,
        )
        if (next !== null) dispatch({ type: 'replace', cues: next })
        setNotice(
          next === null
            ? { tone: 'error', text: '더 나눌 수 없는 짧은 문장입니다.' }
            : null,
        )
      },
      onJoin: (id) => {
        const next = joinNext(latest.current, id, language)
        if (next !== null) dispatch({ type: 'replace', cues: next })
        setNotice(
          next === null
            ? { tone: 'error', text: '합치면 한 화면에 담기에 너무 깁니다.' }
            : null,
        )
      },
      onRemove: (id) => {
        dispatch({ type: 'remove', id })
        setOpenId(null)
        setNotice({ tone: 'ok', text: '문장을 지웠습니다.' })
      },
      onChange: (id, patch) => {
        if (clip.isPlaying()) clip.pause()
        typing.current = true
        dispatch({ type: 'edit', id, patch })
        setNotice(null)
      },
    }
  }, [clip, dispatch, language, locate])

  // 연 줄은 언제나 보이는 자리에 둔다.
  useEffect(() => {
    if (openId !== null) bringIntoView(list.current, openId)
  }, [openId])
  // 이어서 볼 때는 목록이 따라가되, 고치거나 둘러보는 사람은 끌고 가지 않는다.
  useEffect(() => {
    if (playingId === null || isEditable(document.activeElement)) return
    const following =
      clip.isPlaying() && Date.now() - touchedListAt.current > FOLLOW_PAUSE_MS
    if (!following && Date.now() - scrubbedAt.current > SCRUB_FOLLOW_MS) return
    bringIntoView(list.current, playingId)
  }, [clip, playingId])

  const problems = useMemo(
    () => draftProblems(cues ?? [], durationMs),
    [cues, durationMs],
  )
  // 고치는 대로 영상 위에 바로 보인다. 저장해야 시청자에게 나간다. 글자를 치는
  // 손이 먼저이므로 영상 쪽은 한 박자 늦게 따라와도 된다.
  const shown = useDeferredValue(cues)
  const preview = useMemo(
    () => [
      {
        language: track.language,
        label: track.label,
        url: track.url,
        isDefault: true,
        isAutoGenerated: track.isAutoGenerated,
        cues: sortDraft(shown ?? []),
      },
    ],
    [shown, track],
  )
  const checks = useMemo(() => (cues ?? []).filter(needsCheck).length, [cues])
  const blanks = useMemo(() => (cues ?? []).filter(isBlank).length, [cues])
  const written = (cues?.length ?? 0) - blanks
  const counted = { ...track, sentences: cues?.length ?? 0, blanks, checks }

  const wasPublished = useRef(track.isPublished)
  useEffect(() => {
    if (wasPublished.current === track.isPublished) return
    wasPublished.current = track.isPublished
    setNotice({
      tone: 'ok',
      text: track.isPublished
        ? '시청자에게 공개했습니다'
        : '시청자에게 숨겼습니다',
    })
  }, [track.isPublished])

  const add = (): void => {
    if (cues === null) return
    nextId.current += 1
    const id = `new-${String(nextId.current)}`
    const next = insertCue(cues, positionMs.current, durationMs, id)
    if (next === null) {
      setNotice({ tone: 'error', text: NO_ROOM_TEXT })
      return
    }
    clip.pause()
    dispatch({ type: 'replace', cues: next })
    setNotice(null)
    setOpenId(id)
  }
  const goToNext = (isWaiting: (cue: DraftCue) => boolean): void => {
    const cue = nextWaiting(cues ?? [], positionMs.current, isWaiting)
    if (cue === null) return
    setOpenId(cue.id)
    actions.onPlay(cue.id)
  }
  const replaceAll = (from: string, to: string): void => {
    if (cues === null) return
    const count = countWord(cues, from)
    dispatch({
      type: 'replace',
      cues: cues.map((cue) => ({
        ...cue,
        text: replaceWord(cue.text, from, to),
      })),
    })
    setPanel(null)
    setNotice({ tone: 'ok', text: `이름을 ${String(count)}곳 바꿨습니다` })
  }
  const showBeside = async (next: string): Promise<void> => {
    localStorage.setItem(besideKey(episodeId, language), next)
    setSide(next)
    dispatch({ type: 'pair', originals: await readSide(base, next) })
  }
  const undo = useCallback((): void => {
    dispatch({ type: 'undo' })
    setNotice(null)
  }, [dispatch])
  const redo = useCallback((): void => {
    dispatch({ type: 'redo' })
    setNotice(null)
  }, [dispatch])
  const onRetime = useCallback(
    (id: string, patch: Partial<CueTime>, stroke: number): void => {
      typing.current = false
      dispatch({ type: 'edit', id, patch, stroke })
      setNotice(null)
    },
    [dispatch],
  )

  // 공개한 자막을 텅 비워 저장하면 시청자에게는 빈 언어가 남는다.
  const savable =
    cues !== null &&
    dirty &&
    !saving &&
    problems.size === 0 &&
    (written > 0 || !track.isPublished)
  const save = async (): Promise<void> => {
    if (cues === null || !savable) return
    setSaving(true)
    setNotice(null)
    // 아직 확인하지 않은 표시는 남겨 두어, 나중에 이어서 볼 수 있다.
    const sent = sortDraft(cues).map((cue) => ({
      ...cue,
      text: cue.text.trim(),
    }))
    try {
      const response = await fetch(base + language, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          version,
          cues: sent.map(({ startMs, endMs, text, check }) => ({
            startMs,
            endMs,
            text,
            check,
          })),
        }),
      })
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        setNotice({
          tone: 'error',
          text:
            response.status === 409
              ? '그 사이 자막이 바뀌었습니다. 새로고침한 뒤 다시 고쳐 주세요.'
              : (readApiError(payload)?.message ??
                '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'),
        })
        return
      }
      setVersion(SubtitleDocumentSchema.parse(payload).version)
      dispatch({ type: 'saved', from: cues, sent })
      setNotice({ tone: 'ok', text: '저장했습니다' })
      onSaved()
    } catch {
      setNotice({
        tone: 'error',
        text: '네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
      })
    } finally {
      setSaving(false)
    }
  }

  useEditorKeys({
    video,
    clip,
    save: () => void save(),
    undo,
    redo,
    move: (step) => {
      const all = latest.current
      const at = all.findIndex((cue) => cue.id === (openId ?? playingId))
      const next = all[step < 0 ? Math.max(0, at - 1) : at + 1]
      if (next !== undefined) actions.onOpen(next.id)
    },
    add,
  })

  const failure = notice?.tone === 'error' ? notice.text : warning
  const status =
    notice?.tone === 'ok'
      ? notice.text
      : dirty
        ? '저장하지 않은 수정이 있습니다'
        : track.isPublished
          ? '모두 저장됨'
          : '저장됨 · 시청자에게는 아직 보이지 않습니다'
  const others = tracks.filter(
    (other) => other.language !== language && other.sentences > other.blanks,
  )
  const goToProblem = (): void => {
    const cue = cues?.find((candidate) => problems.has(candidate.id))
    if (cue !== undefined) actions.onOpen(cue.id)
  }

  return (
    <SubtitleFrame
      title={title}
      backHref={backHref}
      onBack={onBack}
      status={
        <p role="status" data-tone={notice?.tone === 'ok' ? 'ok' : undefined}>
          {subtitleLanguageLabel(language)}
          {cues === null ? '' : ` · ${status}`}
        </p>
      }
      tools={
        <div className="studio-subtitle-tools">
          <IconButton
            label="되돌리기"
            disabled={past.length === 0}
            icon={<Undo2 aria-hidden="true" />}
            onClick={undo}
          />
          <IconButton
            className="studio-subtitle-redo"
            label="다시 하기"
            disabled={future.length === 0}
            icon={<Redo2 aria-hidden="true" />}
            onClick={redo}
          />
          <DropdownMenu
            className="studio-subtitle-menu"
            trigger={
              <IconButton
                label="더 보기"
                disabled={busy}
                icon={<EllipsisVertical aria-hidden="true" />}
              />
            }
            items={[
              ...(others.length > 1
                ? [
                    {
                      id: 'side',
                      label: '나란히 볼 언어 바꾸기',
                      icon: <Columns2 size={16} aria-hidden="true" />,
                      onSelect: () => {
                        setPanel('side')
                      },
                    },
                  ]
                : []),
              ...(track.isAutoGenerated && language === SUBTITLE_TARGET_LANGUAGE
                ? [
                    {
                      id: 'remake',
                      label: '처음부터 다시 만들기',
                      icon: <RefreshCw size={16} aria-hidden="true" />,
                      onSelect: onRemake,
                    },
                  ]
                : []),
              // 저장하지 않은 문장은 아직 공개할 수 없다.
              ...trackMenu(counted, outer, () => {
                downloadText(
                  `${title}.${language}.srt`,
                  cuesToSrt(sortDraft(cues ?? [])),
                )
              }).map((item) =>
                item.id === 'publish' && !track.isPublished && dirty
                  ? { ...item, disabled: true }
                  : item,
              ),
            ]}
          />
          {track.isPublished || dirty || saving || written === 0 ? (
            <Button
              type="button"
              loading={saving}
              disabled={!savable}
              onClick={() => void save()}
            >
              저장
            </Button>
          ) : (
            <Button
              type="button"
              loading={busy}
              onClick={() => {
                outer.onPublish(counted)
              }}
            >
              공개
            </Button>
          )}
        </div>
      }
    >
      {failure === null ? null : (
        <p role="alert" className="studio-subtitle-failure">
          {failure}
        </p>
      )}
      <section className="studio-subtitle-editor" aria-label="자막 고치기">
        <div className="studio-subtitle-stage">
          <HlsPlayer
            bare
            masterUrl={media.masterUrl}
            posterUrl={media.posterUrl}
            startAtSec={0}
            durationSec={media.durationSec}
            subtitles={preview}
            onVideo={onVideo}
            onSound={wave.receive}
            onProgress={onProgress}
            onWatchedSeconds={noop}
            onEnded={noop}
            onError={noop}
          />
        </div>
        <SubtitleTimeline
          video={video}
          cues={(typing.current ? shown : cues) ?? NO_CUES}
          openId={openId}
          playingId={playingId}
          durationMs={durationMs}
          wave={wave}
          onSelect={actions.onOpen}
          onScrub={onScrub}
          onRetime={onRetime}
        />
        <div className="studio-subtitle-list">
          <header>
            <strong>
              {cues === null
                ? subtitleLanguageLabel(language)
                : `${String(cues.length)}문장`}
            </strong>
            {problems.size > 0 ? (
              <button
                type="button"
                className="studio-subtitle-waiting"
                data-problem="true"
                title="고쳐야 저장할 수 있습니다"
                onClick={goToProblem}
              >
                고칠 문장 {String(problems.size)}개
              </button>
            ) : blanks > 0 ? (
              <button
                type="button"
                className="studio-subtitle-waiting"
                onClick={() => {
                  goToNext(isBlank)
                }}
              >
                쓸 문장 {String(blanks)}개
              </button>
            ) : checks === 0 ? null : (
              <button
                type="button"
                className="studio-subtitle-waiting"
                onClick={() => {
                  goToNext(needsCheck)
                }}
              >
                확인할 문장 {String(checks)}개
              </button>
            )}
            <div>
              <button
                type="button"
                disabled={cues === null}
                aria-expanded={panel === 'names'}
                onClick={() => {
                  setPanel((open) => (open === 'names' ? null : 'names'))
                }}
              >
                이름 바꾸기
              </button>
              <button
                type="button"
                disabled={cues === null}
                title="지금 재생 위치에 넣습니다"
                onClick={add}
              >
                <Plus aria-hidden="true" /> <span>문장 추가</span>
              </button>
            </div>
            {panel === 'names' && cues !== null ? (
              <SubtitleReplace cues={cues} onReplace={replaceAll} />
            ) : null}
            {panel === 'side' ? (
              <label className="studio-subtitle-spoken">
                <span>나란히 볼 언어</span>
                <select
                  autoFocus
                  value={side ?? ''}
                  onChange={(event) => {
                    setPanel(null)
                    void showBeside(event.target.value)
                  }}
                >
                  {others.map((other) => (
                    <option key={other.language} value={other.language}>
                      {subtitleLanguageLabel(other.language)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </header>
          {cues === null ? (
            <div
              className="studio-subtitle-skeleton"
              aria-busy={notice === null}
            >
              {notice === null
                ? SKELETON_ROWS.map((row) => <span key={row} />)
                : null}
            </div>
          ) : cues.length === 0 ? (
            <div className="studio-subtitle-blank">
              <p>
                영상을 재생하다가 말이 시작되는 곳에서 문장을 추가해 주세요.
              </p>
              <Button type="button" variant="secondary" onClick={add}>
                지금 위치에 문장 추가
              </Button>
            </div>
          ) : (
            <SubtitleRows
              ref={list}
              cues={cues}
              problems={problems}
              openId={openId}
              playingId={playingId}
              language={language}
              originalLanguage={side ?? undefined}
              actions={actions}
              onTouch={touchList}
            />
          )}
        </div>
      </section>
      {asking}
    </SubtitleFrame>
  )
}
