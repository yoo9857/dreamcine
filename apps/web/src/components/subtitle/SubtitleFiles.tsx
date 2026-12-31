'use client'

import {
  SUBTITLE_LANGUAGES,
  subtitleLanguageLabel,
  type SubtitleCue,
} from '@aidream/core'
import { Button, IconButton } from '@aidream/ui'
import { X } from 'lucide-react'
import React, { useRef, useState, type DragEvent, type ReactNode } from 'react'

import { readSubtitleFile, type ReadSubtitle } from './subtitle-file'
import { sendSubtitle } from './use-subtitle-send'

interface Picked {
  readonly id: number
  readonly name: string
  readonly read: ReadSubtitle | null
  readonly language: string
  /** 읽지 못했거나 등록하지 못한 까닭. */
  readonly problem: string | null
}

/** 파일을 영상에 맞추며 달라진 것. 말없이 바꾸지 않는다. */
export function changesText(read: ReadSubtitle): string | null {
  const parts = [
    read.outside > 0
      ? `영상이 끝난 뒤의 ${String(read.outside)}문장을 뺐습니다.`
      : '',
    read.squeezed > 0
      ? `너무 짧게 지나가는 ${String(read.squeezed)}문장을 뺐습니다.`
      : '',
    read.shortened > 0
      ? `너무 긴 ${String(read.shortened)}문장의 뒤를 잘랐습니다.`
      : '',
  ].filter((part) => part !== '')
  return parts.length === 0 ? null : parts.join(' ')
}

export function SubtitleFiles({
  base,
  existing,
  durationSec,
  onDone,
}: {
  /** 뒤에 언어를 붙이는 주소. */
  readonly base: string
  /** 이미 자막이 있는 언어. */
  readonly existing: readonly string[]
  readonly durationSec: number
  readonly onDone: (languages: readonly string[]) => void
}): ReactNode {
  const [picked, setPicked] = useState<readonly Picked[]>([])
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const nextId = useRef(0)
  const done = useRef<readonly string[]>([])

  const take = async (files: readonly File[]): Promise<void> => {
    const added = await Promise.all(
      files.map(async (file): Promise<Picked> => {
        const read = await readSubtitleFile(file, durationSec * 1000)
        nextId.current += 1
        const failed = typeof read === 'string'
        return {
          id: nextId.current,
          name: file.name,
          read: failed ? null : read,
          language: failed ? '' : (read.language ?? ''),
          problem: failed ? read : null,
        }
      }),
    )
    setPicked((before) => [...before, ...added])
  }
  const change = (id: number, patch: Partial<Picked>): void => {
    setPicked((before) =>
      before.map((file) => (file.id === id ? { ...file, ...patch } : file)),
    )
  }
  const ready = picked.filter((file) => file.read !== null)
  const twice = (file: Picked): boolean =>
    file.language !== '' &&
    ready.some(
      (other) => other.id !== file.id && other.language === file.language,
    )
  const sendable =
    ready.length > 0 &&
    ready.every((file) => file.language !== '' && !twice(file))

  const register = async (): Promise<void> => {
    setBusy(true)
    const results: Picked[] = []
    // 한꺼번에 보내면 같은 회차를 두고 서로 기다린다.
    for (const file of ready) {
      const result = await sendSubtitle('POST', base + file.language, {
        cues: toBody(file.read?.cues ?? []),
        replace: existing.includes(file.language),
      })
      if (typeof result === 'string') results.push({ ...file, problem: result })
      else done.current = [...done.current, file.language]
    }
    setBusy(false)
    setPicked(results)
    if (results.length === 0) onDone(done.current)
  }
  const onDrop = (event: DragEvent): void => {
    event.preventDefault()
    setOver(false)
    void take([...event.dataTransfer.files])
  }

  return (
    <section
      className="studio-subtitle-ask"
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => {
        setOver(false)
      }}
      onDrop={onDrop}
    >
      <h2>자막 파일을 올려 주세요</h2>
      <p>SRT와 VTT를 읽습니다. 언어마다 파일 하나씩입니다.</p>
      <label className="studio-subtitle-drop" data-over={over}>
        <input
          type="file"
          multiple
          disabled={busy}
          onChange={(event) => {
            const files = [...(event.target.files ?? [])]
            // 같은 파일을 고쳐서 다시 골라도 알아채게 비운다.
            event.target.value = ''
            void take(files)
          }}
        />
        <span>{picked.length === 0 ? '파일 고르기' : '파일 더 고르기'}</span>
      </label>
      <ul className="studio-subtitle-files">
        {picked.map((file) => (
          <li key={file.id}>
            <strong title={file.name}>{file.name}</strong>
            <IconButton
              label={`${file.name} 빼기`}
              disabled={busy}
              icon={<X aria-hidden="true" />}
              onClick={() => {
                setPicked((before) =>
                  before.filter((other) => other.id !== file.id),
                )
              }}
            />
            {file.read === null ? null : (
              <FileDetail
                file={file}
                read={file.read}
                existing={existing.includes(file.language)}
                twice={twice(file)}
                busy={busy}
                onLanguage={(language) => {
                  change(file.id, { language, problem: null })
                }}
              />
            )}
            {file.problem === null ? null : <p role="alert">{file.problem}</p>}
          </li>
        ))}
      </ul>
      {ready.length === 0 ? null : (
        <footer>
          <Button
            type="button"
            size="lg"
            loading={busy}
            disabled={!sendable}
            onClick={() => void register()}
          >
            {String(ready.length)}개 언어 등록
          </Button>
        </footer>
      )}
    </section>
  )
}

function toBody(cues: readonly SubtitleCue[]): readonly SubtitleCue[] {
  return cues.map(({ startMs, endMs, text }) => ({ startMs, endMs, text }))
}

function FileDetail({
  file,
  read,
  existing,
  twice,
  busy,
  onLanguage,
}: {
  readonly file: Picked
  readonly read: ReadSubtitle
  readonly existing: boolean
  readonly twice: boolean
  readonly busy: boolean
  readonly onLanguage: (language: string) => void
}): ReactNode {
  const changes = changesText(read)
  return (
    <>
      <select
        aria-label={`${file.name}의 언어`}
        data-empty={file.language === ''}
        value={file.language}
        disabled={busy}
        onChange={(event) => {
          onLanguage(event.target.value)
        }}
      >
        <option value="" disabled>
          언어 고르기
        </option>
        {SUBTITLE_LANGUAGES.map(({ code, label }) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
      <small>
        {read.cues.length.toLocaleString('ko')}문장
        {/* 글자가 깨졌는지 첫 문장으로 알 수 있다. */}
        <q lang={file.language === '' ? undefined : file.language} dir="auto">
          {read.cues[0]?.text.replace(/\n/gu, ' ')}
        </q>
      </small>
      {changes === null ? null : <p>{changes}</p>}
      {twice ? (
        <p role="alert">같은 언어를 고른 파일이 또 있습니다.</p>
      ) : existing ? (
        <p>지금 있는 {subtitleLanguageLabel(file.language)} 자막을 바꿉니다.</p>
      ) : null}
    </>
  )
}
