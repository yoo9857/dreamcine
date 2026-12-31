'use client'

import type { SubtitleJobResponse } from '@aidream/core'
import { Button } from '@aidream/ui'
import React, { type ReactNode } from 'react'

import { HlsPlayer } from '@/src/components/player/HlsPlayer'
import type { PlayerSubtitle } from '@/src/hooks/use-subtitles'

import type { SubtitleMedia } from './SubtitleEditor'
import { SubtitleFrame } from './SubtitleFrame'
import { FAILURE_TEXT } from './SubtitleHome'
import {
  SubtitleLanguageField,
  type SubtitleChoice,
} from './SubtitleLanguageField'

const noop = (): void => undefined

/** 고르는 화면의 틀. 고르는 동안에도 영상과 자막을 시청자처럼 볼 수 있다. */
export function SubtitleIntro({
  title,
  backHref,
  onBack,
  media,
  subtitles,
  children,
}: {
  readonly title: string
  readonly backHref: string
  readonly onBack: (() => void) | undefined
  readonly media: SubtitleMedia
  readonly subtitles: readonly PlayerSubtitle[]
  readonly children: ReactNode
}): ReactNode {
  return (
    <SubtitleFrame title={title} backHref={backHref} onBack={onBack}>
      <div className="studio-subtitle-intro">
        <div className="studio-subtitle-stage">
          <HlsPlayer
            masterUrl={media.masterUrl}
            posterUrl={media.posterUrl}
            startAtSec={0}
            durationSec={media.durationSec}
            subtitles={subtitles}
            onProgress={noop}
            onWatchedSeconds={noop}
            onEnded={noop}
            onError={noop}
          />
        </div>
        {children}
      </div>
    </SubtitleFrame>
  )
}

export function SubtitleStart({
  job,
  remaking,
  choice,
  busy,
  error,
  onChoose,
  onRequest,
}: {
  readonly job: SubtitleJobResponse | null
  readonly remaking: boolean
  readonly choice: SubtitleChoice | undefined
  readonly busy: boolean
  readonly error: string | null
  readonly onChoose: (choice: SubtitleChoice) => void
  readonly onRequest: () => void
}): ReactNode {
  const failed = job?.status === 'FAILED'
  return (
    <section className="studio-subtitle-ask">
      <h2>
        {failed ? '자막을 만들지 못했습니다' : '영상에서 어떤 언어로 말하나요?'}
      </h2>
      <p>
        {failed
          ? `${FAILURE_TEXT[job.errorCode ?? ''] ?? '제작 중 문제가 생겼습니다.'} 언어를 확인해 주세요.`
          : remaking
            ? '새 자막이 완성되면 지금 자막과 직접 고친 문장을 대신합니다.'
            : 'ilog가 대사를 듣고 한국어 자막을 만듭니다.'}
      </p>
      <SubtitleLanguageField
        value={choice}
        onChange={onChoose}
        disabled={busy}
      />
      <footer>
        {error === null ? null : <p role="alert">{error}</p>}
        <Button
          type="button"
          size="lg"
          loading={busy}
          disabled={choice === undefined}
          onClick={onRequest}
        >
          한국어 자막 만들기
        </Button>
      </footer>
    </section>
  )
}
