import type { CreateCreatorApplicationInput, CreatorTrack } from '@aidream/core'

import { db } from '../client.js'
import { executeDb } from '../errors.js'

export const CREATOR_APPLICATION_ROUND = '2026-FOUNDING'

export interface CreatorApplicationRecord {
  id: string
  email: string
  track: CreatorTrack | null
  status: 'SUBMITTED' | 'REVIEWING' | 'SHORTLISTED' | 'ACCEPTED' | 'REJECTED'
  createdAt: Date
  updatedAt: Date
}

export function saveCreatorApplication(
  input: CreateCreatorApplicationInput,
  now: Date,
): Promise<CreatorApplicationRecord> {
  const data = {
    displayName: input.displayName,
    email: input.email,
    portfolioUrl: input.portfolioUrl,
    additionalPortfolioUrls: input.additionalPortfolioUrls ?? [],
    socialUrl: input.socialUrl ?? null,
    experience: input.experience ?? null,
    pitch: input.pitch,
    privacyConsentAt: now,
  }
  // 설문은 선택 사항이다. 답 없이 다시 제출해도 이전 답을 지우지 않는다.
  const survey = input.survey === undefined ? {} : { survey: input.survey }

  return executeDb(async () =>
    db.creatorApplication.upsert({
      where: {
        email_round: {
          email: input.email,
          round: CREATOR_APPLICATION_ROUND,
        },
      },
      create: {
        ...data,
        track: input.track ?? null,
        referralSource: input.referralSource ?? null,
        ...survey,
        round: CREATOR_APPLICATION_ROUND,
      },
      update: {
        ...data,
        ...(input.track === undefined ? {} : { track: input.track }),
        ...(input.referralSource === undefined
          ? {}
          : { referralSource: input.referralSource }),
        ...survey,
        status: 'SUBMITTED',
      },
      select: {
        id: true,
        email: true,
        track: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
  )
}
