'use client'

import {
  SubtitleDocumentSchema,
  type SubtitleDocument,
  type SubtitleTrackResponse,
} from '@aidream/core'
import { Button, DropdownMenu, IconButton } from '@aidream/ui'
import {
  EllipsisVertical,
  Plus,
  RefreshCw,
  Save,
  SkipForward,
  Trash2,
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
  draftProblems,
  insertCue,
  nextToCheck,
  NO_ROOM_TEXT,
  replaceWord,
  sortDraft,
  toDraft,
  type DraftCue,
} from './subtitle-draft'
import { keepKey, readKept } from './subtitle-keep'
import { SubtitleReplace } from './SubtitleReplace'
import type { SubtitleRowActions } from './SubtitleRow'
import { SubtitleRows } from './SubtitleRows'
import { useClipPlayer } from './use-clip-player'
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
const SKELETON_ROWS = [0, 1, 2, 3, 4, 5, 6]

const noop = (): void => undefined

async function readDocument(url: string): Promise<SubtitleDocument> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('subtitle-unavailable')
  return SubtitleDocumentSchema.parse(await response.json())
}

export function SubtitleEditor({
  episodeId,
  media,
  track,
  original,
  busy,
  onRemake,
  onDelete,
}: {
  readonly episodeId: string
  readonly media: SubtitleMedia
  readonly track: SubtitleTrackResponse
  readonly original: SubtitleTrackResponse | null
  readonly busy: boolean
  readonly onRemake: () => void
  readonly onDelete: () => void
}): ReactNode {
  const key = keepKey(episodeId, track.language)
  const [version, setVersion] = useState(0)
  const [{ cues, saved, past }, dispatch] = useSubtitleDraft(key, version)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [replacing, setReplacing] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const clip = useClipPlayer()
  const list = useRef<HTMLDivElement>(null)
  const latest = useRef<readonly DraftCue[]>([])
  const positionMs = useRef(0)
  const touchedListAt = useRef(0)
  const nextId = useRef(0)
  latest.current = cues ?? []
  const dirty = cues !== saved
  const durationMs = media.durationSec * 1000
  const base = `/api/episodes/${encodeURIComponent(episodeId)}/subtitles/`

  const load = useCallback(async (): Promise<void> => {
    try {
      const [document, source] = await Promise.all([
        readDocument(base + track.language),
        original === null
          ? null
          : readDocument(base + original.language).catch(() => null),
      ])
      const kept = readKept(key, document.version)
      setVersion(document.version)
      dispatch({
        type: 'open',
        saved: toDraft(document.cues, source?.cues ?? []),
        kept: kept === null ? null : toDraft(kept, source?.cues ?? []),
      })
      if (kept !== null)
        setNotice({
          tone: 'ok',
          text: '저장하지 않고 나갔던 수정을 되살렸습니다.',
        })
    } catch {
      setNotice({
        tone: 'error',
        text: '자막을 불러오지 못했습니다. 새로고침해 주세요.',
      })
    }
  }, [base, dispatch, key, original, track.language])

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
        const next = nextToCheck(
          latest.current.filter((cue) => cue.id !== id),
          find(id)?.startMs ?? 0,
        )
        if (next !== null) visit(next)
        setNotice(
          next === null
            ? { tone: 'ok', text: '확인할 문장을 모두 봤습니다.' }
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
        dispatch({ type: 'edit', id, patch })
        setNotice(null)
      },
    }
  }, [clip, dispatch, locate])

  // 연 줄은 언제나 보이는 자리에 둔다.
  useEffect(() => {
    if (openId !== null) bringIntoView(list.current, openId)
  }, [openId])
  // 이어서 볼 때는 목록이 따라가되, 고치거나 둘러보는 사람은 끌고 가지 않는다.
  useEffect(() => {
    if (
      playingId === null ||
      !clip.isPlaying() ||
      Date.now() - touchedListAt.current < FOLLOW_PAUSE_MS ||
      isEditable(document.activeElement)
    )
      return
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
  const waiting = useMemo(
    () => (cues ?? []).filter((cue) => cue.check !== undefined).length,
    [cues],
  )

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
  const goToCheck = (): void => {
    const cue = nextToCheck(cues ?? [], positionMs.current)
    if (cue === null) return
    setOpenId(cue.id)
    actions.onPlay(cue.id)
  }
  const replaceAll = (from: string, to: string): void => {
    if (cues === null) return
    dispatch({
      type: 'replace',
      cues: cues.map((cue) => ({
        ...cue,
        text: replaceWord(cue.text, from, to),
      })),
    })
    setReplacing(false)
    setNotice({ tone: 'ok', text: `'${from}'을(를) '${to}'(으)로 바꿨습니다.` })
  }
  const undo = useCallback((): void => {
    dispatch({ type: 'undo' })
    setNotice(null)
  }, [dispatch])

  const savable =
    cues !== null && cues.length > 0 && dirty && !saving && problems.size === 0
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
      const response = await fetch(base + track.language, {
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
      setNotice({ tone: 'ok', text: '저장했습니다. 시청자에게 바로 보입니다.' })
    } catch {
      setNotice({
        tone: 'error',
        text: '네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
      })
    } finally {
      setSaving(false)
    }
  }

  const shortcuts = useRef({ save, undo })
  shortcuts.current = { save, undo }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!event.ctrlKey && !event.metaKey) return
      const pressed = event.key.toLowerCase()
      if (pressed === 's') void shortcuts.current.save()
      // 글을 쓰는 중에는 브라우저의 되돌리기가 글자 단위로 더 잘 되돌린다.
      else if (pressed === 'z' && !event.shiftKey && !isEditable(event.target))
        shortcuts.current.undo()
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const status: { readonly tone: string; readonly text: string } =
    notice ??
    (problems.size > 0
      ? {
          tone: 'error',
          text: `${String(problems.size)}개 문장을 고쳐야 저장할 수 있습니다.`,
        }
      : dirty
        ? { tone: 'dirty', text: '저장하지 않은 수정이 있습니다.' }
        : {
            tone: 'hint',
            text:
              waiting > 0
                ? '확인할 문장은 AI가 자신 없어 하는 문장입니다.'
                : 'AI가 만든 자막입니다. 이름과 고유명사를 특히 확인해 주세요.',
          })

  return (
    <section className="studio-subtitle-editor" aria-label="자막 고치기">
      <div className="studio-subtitle-stage">
        <HlsPlayer
          masterUrl={media.masterUrl}
          posterUrl={media.posterUrl}
          startAtSec={0}
          durationSec={media.durationSec}
          subtitles={preview}
          onVideo={clip.attach}
          onProgress={onProgress}
          onWatchedSeconds={noop}
          onEnded={noop}
          onError={noop}
        />
        <p className="studio-subtitle-keys">
          <kbd>Ctrl+Enter</kbd> 다음 문장 <kbd>Ctrl+S</kbd> 저장 <kbd>Esc</kbd>{' '}
          닫기
        </p>
      </div>
      <div className="studio-subtitle-list">
        <header>
          <strong>
            {cues === null ? track.label : `${String(cues.length)}문장`}
          </strong>
          <div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={cues === null}
              title="지금 재생 위치에 넣습니다"
              onClick={add}
            >
              <Plus aria-hidden="true" /> 문장 추가
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={cues === null}
              aria-expanded={replacing}
              onClick={() => {
                setReplacing((shown) => !shown)
              }}
            >
              이름 바꾸기
            </Button>
            <DropdownMenu
              className="studio-subtitle-menu"
              trigger={
                <IconButton
                  size="sm"
                  label="더 보기"
                  disabled={busy}
                  icon={<EllipsisVertical aria-hidden="true" />}
                />
              }
              items={[
                {
                  id: 'remake',
                  label: '처음부터 다시 만들기',
                  icon: <RefreshCw size={16} aria-hidden="true" />,
                  onSelect: onRemake,
                },
                {
                  id: 'delete',
                  label: '자막 지우기',
                  icon: <Trash2 size={16} aria-hidden="true" />,
                  destructive: true,
                  onSelect: onDelete,
                },
              ]}
            />
          </div>
          {replacing && cues !== null ? (
            <SubtitleReplace cues={cues} onReplace={replaceAll} />
          ) : null}
        </header>
        {cues === null ? (
          <div className="studio-subtitle-skeleton" aria-busy={notice === null}>
            {notice === null
              ? SKELETON_ROWS.map((row) => <span key={row} />)
              : null}
          </div>
        ) : (
          <SubtitleRows
            ref={list}
            cues={cues}
            problems={problems}
            openId={openId}
            playingId={playingId}
            originalLanguage={original?.language}
            actions={actions}
            onTouch={touchList}
          />
        )}
        <footer>
          <p data-tone={status.tone} role="status">
            {status.text}
          </p>
          <div>
            <IconButton
              label="되돌리기"
              disabled={past.length === 0}
              icon={<Undo2 aria-hidden="true" />}
              onClick={undo}
            />
            {waiting === 0 ? null : (
              <Button type="button" variant="secondary" onClick={goToCheck}>
                <SkipForward aria-hidden="true" /> 확인할 문장 {String(waiting)}
                개
              </Button>
            )}
            <Button
              type="button"
              loading={saving}
              disabled={!savable}
              onClick={() => void save()}
            >
              <Save aria-hidden="true" /> 저장
            </Button>
          </div>
        </footer>
      </div>
    </section>
  )
}
