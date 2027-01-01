'use client'

import React, { useState, type ReactNode } from 'react'

import {
  daysLeftLabel,
  monthDayLabel,
  type OpenCallToday,
} from '@/src/lib/listing-dates'

type Category = '전체' | OpenCallToday['kind']

const KIND_COLOR: Readonly<Record<OpenCallToday['kind'], string>> = {
  공모전: 'var(--event-coral)',
  영화제: 'var(--event-cyan)',
}

/** 띠에 보일 AI 제작 도구. `fullBleed` 는 앱 아이콘처럼 칸을 꽉 채우는 로고. */
const AI_TOOLS: readonly {
  readonly name: string
  readonly logo: string
  readonly fullBleed?: boolean
}[] = [
  { name: 'ChatGPT', logo: '/brand/ai-tools/openai.svg' },
  { name: 'Claude', logo: '/brand/ai-tools/claude.svg' },
  { name: 'Midjourney', logo: '/brand/ai-tools/midjourney.svg' },
  { name: 'Gemini', logo: '/brand/ai-tools/gemini.svg' },
  { name: 'Seedance', logo: '/brand/ai-tools/seedance.png' },
  {
    name: 'Higgsfield',
    logo: '/brand/ai-tools/higgsfield.png',
    fullBleed: true,
  },
  { name: 'Runway', logo: '/brand/ai-tools/runway.png', fullBleed: true },
  { name: 'Pika', logo: '/brand/ai-tools/pika.svg' },
]

export function EventsBoard({
  calls,
}: {
  /** 오늘 낼 수 있는 것. 마감이 가까운 순서다. */
  readonly calls: readonly OpenCallToday[]
}): ReactNode {
  const [category, setCategory] = useState<Category>('전체')
  const visible = calls.filter(
    (call) => category === '전체' || call.kind === category,
  )
  return (
    <section className="events-board events-board-modern">
      {/* 작품·작가 목록과 같은 머리 카드. 페이지마다 첫 화면 구성이 같아야 길을 잃지 않는다. */}
      <header className="events-page-hero">
        <div>
          <span>EVENTS &amp; OPEN CALLS</span>
          <h1>이벤트</h1>
          <p>AI 영상을 낼 수 있는 공모전과 영화제를 모았습니다.</p>
        </div>
        <p className="events-page-count">
          지금 낼 수 있는 곳 <strong>{calls.length + 1}</strong>
        </p>
      </header>
      {/* 작품 제작에 쓰이는 AI 도구. 제휴 표시가 아니다 — 회사 로고를 "제휴 브랜드"
          로 묶으면 실제 관계와 다르게 읽힌다. 로고 출처: Simple Icons(CC0),
          각 회사 공식 사이트 아이콘, Wikimedia Commons(Midjourney, 퍼블릭 도메인). */}
      <div className="events-marquee" aria-label="작품 제작에 쓰이는 AI 도구">
        <div className="events-marquee-track">
          {[...AI_TOOLS, ...AI_TOOLS].map((tool, index) => (
            <span
              className="events-brand"
              key={`${tool.name}-${String(index)}`}
              // 두 번째 묶음은 끊김 없는 흐름을 위한 복제라 읽지 않게 한다
              aria-hidden={index >= AI_TOOLS.length ? true : undefined}
            >
              <span
                className={
                  tool.fullBleed
                    ? 'events-brand-logo is-full'
                    : 'events-brand-logo'
                }
                aria-hidden="true"
              >
                <img src={tool.logo} alt="" loading="lazy" />
              </span>
              {tool.name}
            </span>
          ))}
        </div>
      </div>
      <article
        className="events-feature-modern"
        style={
          { '--event-accent': 'var(--event-coral)' } as React.CSSProperties
        }
      >
        <div className="events-feature-modern-image">
          <img src="/brand/event.png" alt="AI 미디어 창작자 모집" />
        </div>
        <div className="events-feature-modern-copy">
          <div className="event-card-top">
            <span className="event-category">크리에이터 모집</span>
            <span className="event-deadline">상시 모집</span>
          </div>
          <p className="events-feature-kicker">
            CO-HOSTED BY DREAMFIXO × CINEPIXO
          </p>
          <h2>AI 미디어 창작자 모집</h2>
          <p>당신의 스토리가 세상을 움직이는 콘텐츠가 됩니다.</p>
          <div className="events-card-line">
            <span>마감 없이 받습니다</span>
            <span>Dreamfixo × CinePixo</span>
          </div>
          <a href="/creator-apply">
            지금 지원하기 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </article>
      <div className="events-list-head events-modern-list-head">
        <div>
          <p className="events-eyebrow">OPEN CALLS &amp; MORE</p>
          <h2>지금 낼 수 있어요</h2>
        </div>
        <div className="events-tabs" role="tablist" aria-label="종류">
          {(['전체', '공모전', '영화제'] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={category === item}
              className={category === item ? 'is-active' : ''}
              onClick={() => {
                setCategory(item)
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      <div className="events-grid events-modern-grid">
        {visible.map((call) => (
          <article
            className="event-card event-card-modern"
            key={call.id}
            style={
              { '--event-accent': KIND_COLOR[call.kind] } as React.CSSProperties
            }
          >
            <a href={call.href} target="_blank" rel="noopener noreferrer">
              <div className="event-card-top">
                <span className="event-category">{call.kind}</span>
                <span className="event-deadline">{call.highlight}</span>
              </div>
              <div className="event-art">
                <span>{daysLeftLabel(call.daysLeft)}</span>
              </div>
              <h3>{call.title}</h3>
              <p>{call.detail}</p>
              <div className="event-card-meta">
                <span>{call.organizer}</span>
                <strong>{monthDayLabel(call.closesOn)} 마감</strong>
              </div>
              <span className="sr-only">(새 창)</span>
            </a>
          </article>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="events-empty">지금 접수 중인 곳이 없습니다.</p>
      ) : (
        <p className="events-note">
          주최 측 공식 페이지에서 확인한 내용입니다. 내기 전에 조건을 다시
          확인해 주세요.
        </p>
      )}
    </section>
  )
}
