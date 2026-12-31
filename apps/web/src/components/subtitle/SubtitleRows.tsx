'use client'

import React, {
  memo,
  startTransition,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type Ref,
} from 'react'

import type { DraftCue, DraftProblem } from './subtitle-draft'
import { SubtitleRow, type SubtitleRowActions } from './SubtitleRow'

/**
 * 두 시간짜리 영화는 1,500문장이 넘는다. 한 묶음씩만 배치하고 다시 그린다.
 * 줄마다 하면 넘길 때 배치를 줄 수만큼 다시 계산해 오히려 느렸다.
 */
const GROUP_SIZE = 40
/** 처음에는 화면을 채울 만큼만 그리고, 나머지는 손이 빈 사이에 채운다. */
const FIRST_GROUPS = 1

interface GroupProps {
  readonly cues: readonly DraftCue[]
  /** 목록 전체의 마지막 문장. */
  readonly lastId: string | undefined
  readonly problems: ReadonlyMap<string, DraftProblem>
  readonly openId: string | null
  readonly playingId: string | null
  readonly language: string
  readonly originalLanguage: string | undefined
  readonly actions: SubtitleRowActions
}

/** 이 묶음에 보이는 것이 하나도 달라지지 않았는가. */
function sameGroup(before: GroupProps, after: GroupProps): boolean {
  return (
    before.lastId === after.lastId &&
    before.openId === after.openId &&
    before.playingId === after.playingId &&
    before.originalLanguage === after.originalLanguage &&
    before.actions === after.actions &&
    before.cues.length === after.cues.length &&
    before.cues.every(
      (cue, index) =>
        cue === after.cues[index] &&
        before.problems.get(cue.id) === after.problems.get(cue.id),
    )
  )
}

const SubtitleGroup = memo(function SubtitleGroup({
  cues,
  lastId,
  problems,
  openId,
  playingId,
  language,
  originalLanguage,
  actions,
}: GroupProps): ReactNode {
  return (
    <ol>
      {cues.map((cue) => (
        <SubtitleRow
          key={cue.id}
          cue={cue}
          last={cue.id === lastId}
          open={cue.id === openId}
          playing={cue.id === playingId}
          problem={problems.get(cue.id) ?? null}
          language={language}
          originalLanguage={originalLanguage}
          actions={actions}
        />
      ))}
    </ol>
  )
}, sameGroup)

export function SubtitleRows({
  ref,
  onTouch,
  ...props
}: Omit<GroupProps, 'lastId'> & {
  readonly ref: Ref<HTMLDivElement>
  /** 사람이 목록을 직접 넘기기 시작했다. */
  readonly onTouch: () => void
}): ReactNode {
  const { cues, openId, playingId } = props
  const [all, setAll] = useState(false)
  useEffect(() => {
    startTransition(() => {
      setAll(true)
    })
  }, [])
  const groups = useMemo(() => {
    const count = Math.ceil(cues.length / GROUP_SIZE)
    return Array.from({ length: count }, (_, index) =>
      cues.slice(index * GROUP_SIZE, (index + 1) * GROUP_SIZE),
    )
  }, [cues])
  return (
    <div
      ref={ref}
      className="studio-subtitle-rows"
      onPointerDown={onTouch}
      onWheel={onTouch}
    >
      {(all ? groups : groups.slice(0, FIRST_GROUPS)).map((group, index) => {
        const has = (id: string | null): string | null =>
          id !== null && group.some((cue) => cue.id === id) ? id : null
        return (
          <SubtitleGroup
            // 앞 문장을 지워 묶음이 밀려도 묶음은 그대로 두고 줄만 옮긴다.
            key={index}
            {...props}
            cues={group}
            lastId={cues[cues.length - 1]?.id}
            openId={has(openId)}
            playingId={has(playingId)}
          />
        )
      })}
    </div>
  )
}
