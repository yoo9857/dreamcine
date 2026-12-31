import React, { type ReactNode } from 'react'

/*
 * 재생기만의 그림 한 벌. 24칸 위에 같은 굵기(1.9)와 같은 둥글기로 그렸고, 상태가
 * '켜짐' 인 것은 속을 채운다. 다른 아이콘 묶음과 섞어 쓰면 굵기가 어긋난다.
 */
function Icon({ children }: { readonly children: ReactNode }): ReactNode {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

/** 재생과 일시정지. 두 그림을 겹쳐 두고 바뀔 때 서로 넘겨받는다. */
export function PlayGlyph({
  running,
}: {
  readonly running: boolean
}): ReactNode {
  return (
    <span className="ilog-player-glyph" data-running={running}>
      <Icon>
        <path
          fill="currentColor"
          d="M6.2 5.1v13.8c0 1.3 1.4 2 2.5 1.4l11-6.9c1-.7 1-2.1 0-2.8l-11-6.9C7.6 3.1 6.2 3.8 6.2 5.1Z"
        />
      </Icon>
      <Icon>
        <rect
          x="5.4"
          y="4"
          width="4.8"
          height="16"
          rx="1.5"
          fill="currentColor"
        />
        <rect
          x="13.8"
          y="4"
          width="4.8"
          height="16"
          rx="1.5"
          fill="currentColor"
        />
      </Icon>
    </span>
  )
}

export function SkipIcon({
  direction,
  seconds,
}: {
  readonly direction: 1 | -1
  readonly seconds: number
}): ReactNode {
  return (
    <Icon>
      <g transform={direction > 0 ? 'matrix(-1 0 0 1 24 0)' : undefined}>
        <path {...LINE} d="M12.4 4.9a8.1 8.1 0 1 1-8 6.6" />
        <path
          fill="currentColor"
          d="M13 2.2v5.4c0 .5-.6.8-1 .5L8.7 5.5c-.4-.3-.4-.9 0-1.2L12 1.7c.4-.3 1 0 1 .5Z"
        />
      </g>
      <text
        x="12"
        y="15.8"
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="800"
        letterSpacing="-0.3"
        fill="currentColor"
      >
        {seconds}
      </text>
    </Icon>
  )
}

export function VolumeIcon({
  muted,
  volume,
}: {
  readonly muted: boolean
  readonly volume: number
}): ReactNode {
  const silent = muted || volume === 0
  return (
    <Icon>
      <path
        fill="currentColor"
        d="M10.9 4.9 6.7 8.4H4.3C3.6 8.4 3 9 3 9.7v4.6c0 .7.6 1.3 1.3 1.3h2.4l4.2 3.5c.8.7 2.1.1 2.1-1V5.9c0-1.1-1.3-1.7-2.1-1Z"
      />
      {silent ? (
        <path {...LINE} d="m16.4 9.7 4.6 4.6m0-4.6-4.6 4.6" />
      ) : (
        <path
          {...LINE}
          d={`M16 9a4.3 4.3 0 0 1 0 6${volume < 0.55 ? '' : 'M18.6 6.3a8 8 0 0 1 0 11.4'}`}
        />
      )}
    </Icon>
  )
}

/** 켜면 속을 채운다. 작은 화면에서도 켜짐과 꺼짐이 한눈에 갈린다. */
export function SubtitleIcon({ on }: { readonly on: boolean }): ReactNode {
  return on ? (
    <Icon>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M5 4h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm1.5 6.35a.95.95 0 0 0 0 1.9h3.7a.95.95 0 0 0 0-1.9Zm6.7 0a.95.95 0 0 0 0 1.9h4.3a.95.95 0 0 0 0-1.9Zm-6.7 3.7a.95.95 0 0 0 0 1.9H13a.95.95 0 0 0 0-1.9Zm9.5 0a.95.95 0 0 0 0 1.9h1.5a.95.95 0 0 0 0-1.9Z"
      />
    </Icon>
  ) : (
    <Icon>
      <rect {...LINE} x="2.95" y="4.95" width="18.1" height="14.1" rx="3" />
      <path {...LINE} d="M6.5 11.3h3.7M13.2 11.3h4.3M6.5 15h6.5M16 15h1.5" />
    </Icon>
  )
}

export function SettingsIcon(): ReactNode {
  return (
    <Icon>
      <path
        {...LINE}
        d="M10.1 5.7L10.5 2.9L13.5 2.9L13.9 5.7L16.5 7.2L19.1 6.1L20.6 8.8L18.4 10.5L18.4 13.5L20.6 15.2L19.1 17.9L16.5 16.8L13.9 18.3L13.5 21.1L10.5 21.1L10.1 18.3L7.5 16.8L4.9 17.9L3.4 15.2L5.6 13.5L5.6 10.5L3.4 8.8L4.9 6.1L7.5 7.2Z"
      />
      <circle {...LINE} cx="12" cy="12" r="2.7" />
    </Icon>
  )
}

export function FloatIcon(): ReactNode {
  return (
    <Icon>
      <path
        {...LINE}
        d="M21 10V7a2.5 2.5 0 0 0-2.5-2.5h-13A2.5 2.5 0 0 0 3 7v9.5A2.5 2.5 0 0 0 5.5 19H9"
      />
      <rect
        x="11.8"
        y="12.5"
        width="10.2"
        height="7.5"
        rx="1.8"
        fill="currentColor"
      />
    </Icon>
  )
}

export function FullscreenIcon({ on }: { readonly on: boolean }): ReactNode {
  return (
    <Icon>
      <path
        {...LINE}
        strokeWidth={2.1}
        d={
          on
            ? 'M9 4v2.5A2.5 2.5 0 0 1 6.5 9H4M20 9h-2.5A2.5 2.5 0 0 1 15 6.5V4M15 20v-2.5a2.5 2.5 0 0 1 2.5-2.5H20M4 15h2.5A2.5 2.5 0 0 1 9 17.5V20'
            : 'M4 9V6.5A2.5 2.5 0 0 1 6.5 4H9M15 4h2.5A2.5 2.5 0 0 1 20 6.5V9M20 15v2.5a2.5 2.5 0 0 1-2.5 2.5H15M9 20H6.5A2.5 2.5 0 0 1 4 17.5V15'
        }
      />
    </Icon>
  )
}

export function ReplayIcon(): ReactNode {
  return (
    <Icon>
      <path {...LINE} strokeWidth={2.1} d="M12.4 4.9a8.1 8.1 0 1 1-8 6.6" />
      <path
        fill="currentColor"
        d="M13.2 2v5.8c0 .5-.6.8-1 .5L8.5 5.5c-.4-.3-.4-.9 0-1.2l3.7-2.8c.4-.3 1 0 1 .5Z"
      />
    </Icon>
  )
}

export function CloseIcon(): ReactNode {
  return (
    <Icon>
      <path {...LINE} d="m6.5 6.5 11 11m0-11-11 11" />
    </Icon>
  )
}

/** 기다리는 동안 도는 고리. */
export function WaitingRing(): ReactNode {
  return (
    <svg
      className="ilog-player-ring"
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="24" cy="24" r="20" />
      <circle cx="24" cy="24" r="20" pathLength="100" />
    </svg>
  )
}
