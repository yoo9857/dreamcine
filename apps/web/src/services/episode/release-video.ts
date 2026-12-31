import {
  AppError,
  type ReleaseTarget,
  type ReleaseVideoInput,
  type ReleaseVideoResult,
} from '@aidream/core'
import {
  findAssetById,
  findAssetOwnership,
  findEpisodeForTransition,
  latestSeasonNumber,
  nextEpisodeNumber,
  softDeleteSeriesCascade,
} from '@aidream/db'

import type { RouteSession } from '@/src/auth/types'
import { getLogger } from '@/src/lib/logger'
import { createSeries } from '@/src/services/series/create-series'
import { uploadSeriesPoster } from '@/src/services/series/upload-series-poster'

import { createEpisode } from './create-episode'
import { publishEpisode } from './publish-episode'
import { saveEpisodeCover } from './save-episode-cover'

/**
 * 예약 전이는 "지금보다 뒤" 만 받는다. 워커는 변환이 끝난 것만 고르므로 이
 * 시각은 하한일 뿐이고, 실제 공개는 변환이 끝난 다음이다.
 */
const PUBLISH_DELAY_MS = 1_000

/**
 * 올린 영상을 작품에 담고 공개까지 끝낸다.
 *
 * 변환을 기다리지 않는다. 변환 중이면 예약으로 넘기고, 끝나는 대로
 * `episode.publishScheduled` 잡이 공개한다. 그래서 창을 닫아도 된다.
 */
export async function releaseVideo(
  session: RouteSession,
  input: ReleaseVideoInput,
  now: Date,
): Promise<ReleaseVideoResult> {
  const ownership = await findAssetOwnership(input.assetId)
  if (ownership?.ownerId !== session.userId) {
    throw new AppError('E_ASSET_NOT_FOUND')
  }
  // 응답을 못 받고 다시 누른 경우다. 같은 영상으로 작품이 둘 생기면 안 된다.
  if (ownership.episodeId !== null) {
    return replay(session, input, ownership.episodeId, now)
  }
  if (ownership.asset.status === 'FAILED') {
    throw new AppError('E_MEDIA_TRANSCODE_FAILED', { assetId: input.assetId })
  }

  const place = await openSeries(session, input)
  let episodeId: string
  let number: number
  try {
    const episode = await addEpisode(session, input, place.seriesId)
    episodeId = episode.id
    number = episode.number
  } catch (error: unknown) {
    // 빈 작품만 남기지 않는다. 다시 누르면 새로 만든다.
    if (place.created) await softDeleteSeriesCascade(place.seriesId)
    throw error
  }

  if (input.cover !== undefined) {
    try {
      const image = await saveEpisodeCover(
        episodeId,
        input.assetId,
        input.cover,
      )
      // 새 작품은 표지가 비어 있다. 채우지 않으면 작품 페이지에 관계없는
      // 기본 그림이 나온다.
      if (place.created) {
        await uploadSeriesPoster(
          place.seriesId,
          session,
          `data:image/webp;base64,${image.toString('base64')}`,
        )
      }
    } catch (error: unknown) {
      // 대표 장면은 나중에 바꿀 수 있다. 이것 때문에 공개를 막지 않는다.
      getLogger().warn({ err: error, episodeId }, 'episode cover not saved')
    }
  }

  return {
    episodeId,
    seriesId: place.seriesId,
    number,
    status:
      input.visibility === 'PRIVATE'
        ? 'DRAFT'
        : await release(session, episodeId, input.assetId, now),
  }
}

/** 공개만 실패했던 초안이면 공개를 마저 한다. 나머지는 지금 상태를 돌려준다. */
async function replay(
  session: RouteSession,
  input: ReleaseVideoInput,
  episodeId: string,
  now: Date,
): Promise<ReleaseVideoResult> {
  const record = await findEpisodeForTransition(episodeId)
  if (record === null) throw new AppError('E_EPISODE_NOT_FOUND')
  const { id, number, seriesId, status } = record.episode
  return {
    episodeId: id,
    seriesId,
    number,
    status:
      status === 'DRAFT' && input.visibility === 'PUBLIC'
        ? await release(session, id, input.assetId, now)
        : status,
  }
}

async function openSeries(
  session: RouteSession,
  input: ReleaseVideoInput,
): Promise<{ readonly seriesId: string; readonly created: boolean }> {
  const target: ReleaseTarget = input.target
  if (target.kind === 'SERIES') {
    return { seriesId: target.seriesId, created: false }
  }
  const series = await createSeries(session, {
    // 작품 이름(120자)이 영상 제목(160자)보다 짧다.
    title:
      target.kind === 'SINGLE'
        ? input.title.slice(0, 120).trim()
        : target.title,
    workType: target.kind === 'SINGLE' ? target.workType : 'SERIES',
    // 한 편짜리는 영상 내용이 곧 작품 소개다.
    ...(target.kind === 'SINGLE' &&
    input.description !== undefined &&
    input.description !== ''
      ? { synopsis: input.description }
      : {}),
    ageRating: input.ageRating,
  })
  return { seriesId: series.id, created: true }
}

async function addEpisode(
  session: RouteSession,
  input: ReleaseVideoInput,
  seriesId: string,
): Promise<{ readonly id: string; readonly number: number }> {
  const create = async (): Promise<{ id: string; number: number }> => {
    const seasonNumber = await latestSeasonNumber(seriesId)
    const number = await nextEpisodeNumber(seriesId, seasonNumber)
    const episode = await createEpisode(session, {
      seriesId,
      seasonNumber,
      number,
      title: input.title,
      assetId: input.assetId,
      ageRating: input.ageRating,
      aiDisclosure: input.aiDisclosure,
      ...(input.description === undefined || input.description === ''
        ? {}
        : { description: input.description }),
      ...(input.tags === undefined ? {} : { tags: input.tags }),
      ...(input.subtitle === undefined ? {} : { subtitle: input.subtitle }),
    })
    return { id: episode.id, number: episode.number }
  }
  try {
    return await create()
  } catch (error: unknown) {
    // 두 탭에서 같은 작품에 동시에 올리면 번호가 겹친다. 한 번만 다시 센다.
    if (
      error instanceof AppError &&
      error.code === 'E_EPISODE_NUMBER_DUPLICATE'
    ) {
      return create()
    }
    throw error
  }
}

async function release(
  session: RouteSession,
  episodeId: string,
  assetId: string,
  now: Date,
): Promise<ReleaseVideoResult['status']> {
  const asset = await findAssetById(assetId)
  const published = await publishEpisode({
    episodeId,
    session,
    now,
    request:
      asset?.status === 'READY'
        ? { action: 'PUBLISH' }
        : {
            action: 'SCHEDULE',
            publishAt: new Date(now.getTime() + PUBLISH_DELAY_MS).toISOString(),
          },
  })
  return published.status
}
