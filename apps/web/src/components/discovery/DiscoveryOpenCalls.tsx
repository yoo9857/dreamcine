import Image from 'next/image'
import Link from 'next/link'
import React, { type ReactNode } from 'react'

import {
  daysLeftLabel,
  monthDayLabel,
  type OpenCallToday,
} from '@/src/lib/listing-dates'

import styles from './open-calls.module.css'

const SHOWN = 5

/**
 * 둘러보기의 공모전·영화제. 왼쪽은 ilog 의 상시 모집, 오른쪽은 밖에서 열린 것을
 * 마감이 가까운 순서로 보여준다. 줄을 누르면 주최 측 공식 페이지가 새 창에 열린다.
 */
export function DiscoveryOpenCalls({
  calls,
}: {
  readonly calls: readonly OpenCallToday[]
}): ReactNode {
  return (
    <section className={styles.section} aria-labelledby="open-calls-title">
      <header className={styles.header}>
        <h2 id="open-calls-title">공모전·영화제</h2>
        <Link href="/events" aria-label="공모전·영화제 모두 보기">
          모두 보기
        </Link>
      </header>
      <div className={styles.body} data-alone={calls.length === 0 || undefined}>
        <Link href="/creator-apply" className={styles.feature}>
          <Image
            src="/brand/creator/cinematic-threshold-poster.jpg"
            alt=""
            fill
            sizes="(max-width: 1050px) 100vw, 480px"
          />
          <span className={styles.featureCopy}>
            <small>ilog · 상시 모집</small>
            <strong>AI 영화·드라마 크리에이터 모집</strong>
            <span>경력·학력·국적 제한 없이, 작품 링크 하나로 지원합니다.</span>
            <b>지원하기</b>
          </span>
        </Link>
        {calls.length === 0 ? null : (
          <ul className={styles.list} aria-label="마감이 가까운 순서">
            {calls.slice(0, SHOWN).map((call) => (
              <li key={call.id}>
                <a href={call.href} target="_blank" rel="noopener noreferrer">
                  <span className={styles.days}>
                    {daysLeftLabel(call.daysLeft)}
                  </span>
                  <span className={styles.name}>
                    <strong>{call.title}</strong>
                    <small>
                      {call.kind} · {call.organizer}
                    </small>
                  </span>
                  <span className={styles.detail}>{call.detail}</span>
                  <span className={styles.terms}>
                    <span>{call.highlight}</span>
                    <small>{monthDayLabel(call.closesOn)} 마감</small>
                  </span>
                  <span className="sr-only">(새 창)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
