import type { AgeRating, WorkType } from '@aidream/core'

export type Visibility = 'PUBLIC' | 'PRIVATE'

export interface SeriesOption {
  readonly id: string
  readonly title: string
  readonly season: number
  /** 최근 회차. 번호가 작은 것부터다. */
  readonly recent: readonly {
    readonly number: number
    readonly thumbUrl: string | null
  }[]
}

export interface DetailsDraft {
  readonly title: string
  readonly tools: readonly string[]
  readonly place: 'SINGLE' | 'SERIES' | 'NEW_SERIES'
  /** 한 편짜리의 형식. 고르지 않으면 화면 비율로 정한다. */
  readonly workType: Exclude<WorkType, 'SERIES'> | null
  readonly seriesId: string
  readonly seriesTitle: string
  readonly description: string
  readonly tags: readonly string[]
  readonly ageRating: AgeRating
}

export const EMPTY_DETAILS: DetailsDraft = {
  title: '',
  tools: [],
  place: 'SINGLE',
  workType: null,
  seriesId: '',
  seriesTitle: '',
  description: '',
  tags: [],
  ageRating: 'ALL',
}
