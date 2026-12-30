'use client'

import { subtitleLanguageLabel, type SubtitleJobResponse } from '@aidream/core'
import { Button, Progress } from '@aidream/ui'
import React, { type ReactNode } from 'react'

import { HlsPlayer } from '@/src/components/player/HlsPlayer'

import type { SubtitleMedia } from './SubtitleEditor'
import { SubtitleFrame } from './SubtitleFrame'
import {
  SubtitleLanguageField,
  type SubtitleChoice,
} from './SubtitleLanguageField'

const FAILURE_TEXT: Readonly<Record<string, string>> = {
  NO_SPEECH: '영상에서 대사를 찾지 못했습니다. 음악만 있는 영상일 수 있습니다.',
  MEDIA: '영상의 소리를 읽지 못했습니다.',
  ENGINE_LOST: '자막을 만들던 중 연결이 끊겼습니다.',
}
/** 엔진은 이 지점까지 대사를 듣고, 그 뒤로 옮긴다. */
const TRANSLATE_FROM = 50

const noop = (): void => undefined

/** 자막이 생기기 전의 화면. 고르고 기다리는 동안에도 영상을 볼 수 있다. */
export function SubtitleIntro({
  title,
  backHref,
  media,
  children,
}: {
  readonly title: string
  readonly backHref: string
  readonly media: SubtitleMedia
  readonly children: ReactNode
}): ReactNode {
  return (
    <SubtitleFrame title={title} backHref={backHref}>
      <div className="studio-subtitle-intro">
        <div className="studio-subtitle-stage">
          <HlsPlayer
            masterUrl={media.masterUrl}
            posterUrl={media.posterUrl}
            startAtSec={0}
            durationSec={media.durationSec}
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
  onBack,
}: {
  readonly job: SubtitleJobResponse | null
  readonly remaking: boolean
  readonly choice: SubtitleChoice | undefined
  readonly busy: boolean
  readonly error: string | null
  readonly onChoose: (choice: SubtitleChoice) => void
  readonly onRequest: () => void
  readonly onBack: () => void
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
        {remaking ? (
          <Button type="button" size="lg" variant="ghost" onClick={onBack}>
            그만두기
          </Button>
        ) : null}
      </footer>
    </section>
  )
}

export function SubtitleWorking({
  job,
  engineOnline,
  busy,
  error,
  onCancel,
}: {
  readonly job: SubtitleJobResponse
  readonly engineOnline: boolean | null
  readonly busy: boolean
  readonly error: string | null
  readonly onCancel: () => void
}): ReactNode {
  const running = job.status === 'RUNNING'
  const language =
    job.sourceLanguage === 'auto'
      ? ''
      : `${subtitleLanguageLabel(job.sourceLanguage)} `
  return (
    <section className="studio-subtitle-ask" role="status">
      {running ? (
        <>
          <strong className="studio-subtitle-percent">
            {String(job.progress)}
            <small>%</small>
          </strong>
          <Progress hideLabel value={job.progress} label="자막 제작 진행률" />
          <h2>
            {job.progress < TRANSLATE_FROM
              ? `${language}대사를 듣고 있습니다`
              : '한국어로 옮기고 있습니다'}
          </h2>
        </>
      ) : (
        <h2>
          {engineOnline === false
            ? '자막 제작이 잠시 쉬고 있습니다'
            : job.ahead === 0
              ? '곧 시작합니다'
              : `앞에 ${String(job.ahead)}개 영상이 있습니다`}
        </h2>
      )}
      <p>
        {engineOnline === false && !running
          ? '다시 시작되면 자동으로 만듭니다. 완성되면 알림을 보냅니다.'
          : '나가도 계속 만듭니다. 완성되면 알림을 보냅니다.'}
      </p>
      <footer>
        {error === null ? null : <p role="alert">{error}</p>}
        <Button
          type="button"
          className="studio-subtitle-cancel"
          variant="ghost"
          disabled={busy}
          onClick={onCancel}
        >
          제작 취소
        </Button>
      </footer>
    </section>
  )
}
