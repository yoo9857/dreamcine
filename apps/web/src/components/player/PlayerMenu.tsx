'use client'

import React, {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'

/** 메뉴가 차지할 수 없는 아래쪽 막대의 높이. */
const CONTROLS_HEIGHT = 92
/** 작은 화면에서는 영상 안에 메뉴가 들어갈 자리가 없다. 아래에서 올라오는 판으로 연다. */
const SMALL_SCREEN = '(max-width: 640px), (max-height: 520px)'

export function PlayerMenu({
  label,
  className,
  face,
  title,
  onOpenChange,
  children,
}: {
  readonly label: string
  readonly className: string
  /** 버튼에 보일 그림과 글. */
  readonly face: ReactNode
  readonly title?: string | undefined
  readonly onOpenChange: (open: boolean) => void
  readonly children: ReactNode
}): ReactNode {
  const root = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const id = useId()

  const change = useCallback(
    (next: boolean): void => {
      setOpen(next)
      onOpenChange(next)
    },
    [onOpenChange],
  )
  const close = useCallback((): void => {
    dialog.current?.close()
  }, [])
  const show = (): void => {
    // 전체 화면에서도 보이고 영상 밖으로도 나올 수 있는 것은 브라우저의 창뿐이다.
    if (window.matchMedia(SMALL_SCREEN).matches) dialog.current?.showModal()
    else {
      const height = root.current?.closest('.ilog-player')?.clientHeight ?? 0
      dialog.current?.style.setProperty(
        '--room',
        `${String(height - CONTROLS_HEIGHT)}px`,
      )
      dialog.current?.show()
    }
    // 브라우저는 맨 앞의 '끄기' 를 짚는다. 지금 고른 것에서 시작해야 화살표가 맞다.
    dialog.current
      ?.querySelector<HTMLInputElement>('input:checked')
      ?.focus({ preventScroll: true })
    change(true)
  }

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: Event): void => {
      if (root.current?.contains(event.target as Node) !== true) close()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [close, open])

  return (
    <div ref={root} className="ilog-player-menu">
      <button
        type="button"
        className={`ilog-player-button ${className}`}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        title={title}
        onClick={open ? close : show}
      >
        {face}
      </button>
      <dialog
        ref={dialog}
        id={id}
        className="ilog-player-panel"
        aria-label={label}
        onClose={() => {
          change(false)
        }}
        onClick={(event) => {
          // 판 바깥의 어두운 곳을 누르면 닫는다.
          if (event.target === event.currentTarget) close()
        }}
      >
        <div>{children}</div>
      </dialog>
    </div>
  )
}

export interface Choice<Value extends string | number> {
  readonly value: Value
  readonly label: string
  readonly lang?: string
}

/** 하나를 고르는 묶음. 브라우저의 라디오라서 화살표 키와 화면 낭독기가 그대로 듣는다. */
export function PlayerChoices<Value extends string | number>({
  legend,
  layout,
  choices,
  value,
  onChange,
}: {
  readonly legend: string
  readonly layout: 'row' | 'list'
  readonly choices: readonly Choice<Value>[]
  readonly value: Value
  readonly onChange: (value: Value) => void
}): ReactNode {
  const name = useId()
  return (
    <fieldset className="ilog-player-choices" data-layout={layout}>
      <legend>{legend}</legend>
      <div>
        {choices.map((choice) => (
          <label key={choice.value} lang={choice.lang}>
            <input
              type="radio"
              name={name}
              checked={choice.value === value}
              onChange={() => {
                onChange(choice.value)
              }}
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
