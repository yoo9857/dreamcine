import {
  SUBTITLE_TARGET_LANGUAGE,
  type RequestSubtitleInput,
} from '@aidream/core'
import { cancelSubtitleJob, requestSubtitleJob } from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'

import { ownedSubtitleEpisode, readyAsset } from './subtitle-access'

export async function requestSubtitle(
  session: RouteSession,
  episodeId: string,
  input: RequestSubtitleInput,
): Promise<void> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  await queueSubtitle(episode.id, readyAsset(episode).id, input)
}

/**
 * 방금 만든 회차의 자막을 맡긴다. 변환을 기다리지 않는다 — 엔진은 변환이 끝난
 * 영상의 일감만 가져가므로 변환이 끝나는 대로 시작된다.
 */
export async function queueSubtitle(
  episodeId: string,
  assetId: string,
  input: RequestSubtitleInput,
): Promise<void> {
  await requestSubtitleJob({
    episodeId,
    assetId,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: SUBTITLE_TARGET_LANGUAGE,
    now: new Date(),
  })
}

/** 만들던 일을 그만둔다. 이미 있는 자막은 그대로 남는다. */
export async function cancelSubtitle(
  session: RouteSession,
  episodeId: string,
): Promise<void> {
  const episode = await ownedSubtitleEpisode(session, episodeId)
  await cancelSubtitleJob(episode.id)
}
