import React, { useState, type ReactNode } from 'react'

import styles from './upload-flow.module.css'

export interface ChipGroup {
  /** 묶음이 하나뿐이면 이름을 붙이지 않는다. */
  readonly label?: string
  readonly options: readonly string[]
}

/**
 * 여러 개를 눌러 고르고, 없으면 적어서 더한다. AI 도구와 태그가 같이 쓴다.
 *
 * 고른 것은 제자리에서 색만 바뀐다. 누를 때마다 버튼이 옮겨 다니면 다음
 * 것을 찾던 눈이 길을 잃는다. 직접 더한 것만 맨 아래 줄에 모인다.
 */
export function ChipPicker({
  label,
  groups,
  value,
  max,
  placeholder,
  clean,
  keyOf,
  onChange,
}: {
  readonly label: string
  readonly groups: readonly ChipGroup[]
  readonly value: readonly string[]
  readonly max: number
  readonly placeholder: string
  /** 적은 글을 저장할 수 있는 이름으로 다듬는다. 쓸 수 없으면 빈 글자. */
  readonly clean: (text: string) => string
  /** 같은 것인지 가리는 값. "kling" 을 적으면 Kling 이 켜진다. */
  readonly keyOf: (name: string) => string
  readonly onChange: (value: readonly string[]) => void
}): ReactNode {
  const [text, setText] = useState('')
  const options = groups.flatMap((group) => group.options)
  const isOn = (name: string): boolean =>
    value.some((item) => keyOf(item) === keyOf(name))
  const isOption = (name: string): boolean =>
    options.some((option) => keyOf(option) === keyOf(name))
  const full = value.length >= max
  const named = groups.some((group) => group.label !== undefined)

  const toggle = (name: string): void => {
    onChange(
      isOn(name)
        ? value.filter((item) => keyOf(item) !== keyOf(name))
        : [...value, name],
    )
  }
  const add = (): void => {
    const next = [...value]
    for (const part of text.split(/[,，\n]/u)) {
      const name = clean(part)
      if (name === '' || next.length >= max) continue
      if (next.some((item) => keyOf(item) === keyOf(name))) continue
      next.push(options.find((item) => keyOf(item) === keyOf(name)) ?? name)
    }
    setText('')
    if (next.length > value.length) onChange(next)
  }

  return (
    <div
      className={styles.picker}
      data-named={named}
      role="group"
      aria-label={label}
    >
      {groups.map((group) => (
        <div key={group.label ?? ''} role="group" aria-label={group.label}>
          {named ? <span aria-hidden="true">{group.label}</span> : null}
          <div className={styles.chips}>
            {group.options.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={isOn(option)}
                disabled={full && !isOn(option)}
                onClick={() => {
                  toggle(option)
                }}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div role="group" aria-label="직접 추가">
        {named ? <span aria-hidden="true">직접</span> : null}
        <div className={styles.chips}>
          <input
            value={text}
            disabled={full}
            placeholder={placeholder}
            aria-label={placeholder}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(event) => {
              setText(event.currentTarget.value)
            }}
            onKeyDown={(event) => {
              // 한글을 조합하는 중의 Enter 는 글자를 끝내는 것이다.
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
              if (text.trim() === '') return
              event.preventDefault()
              add()
            }}
            onBlur={add}
          />
          {text.trim() === '' ? null : (
            <button
              type="button"
              // 누르는 순간 칸이 초점을 잃으면 이 버튼이 먼저 사라진다.
              onPointerDown={(event) => {
                event.preventDefault()
              }}
              onClick={add}
            >
              추가
            </button>
          )}
          {value
            .filter((item) => !isOption(item))
            .map((item) => (
              <button
                key={item}
                type="button"
                aria-label={`${item} 빼기`}
                data-added="true"
                onClick={() => {
                  toggle(item)
                }}
              >
                {item}
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}
