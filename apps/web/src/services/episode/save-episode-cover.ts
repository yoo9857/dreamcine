import { AppError } from '@aidream/core'
import { updateEpisode } from '@aidream/db'
import { BUCKET, IMMUTABLE_1Y, putObject, thumbKey } from '@aidream/storage'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'

const COVER_WIDTH = 1280
const COVER_HEIGHT = 1280

/**
 * 브라우저가 고른 장면을 대표 이미지로 저장한다.
 *
 * 받은 바이트를 그대로 쓰지 않고 다시 인코딩한다. 그림이 아니면 여기서
 * 걸리고, 그림에 숨은 정보도 남지 않는다. 키는 매번 새로 만든다 —
 * `thumbs/` 는 1년 불변 캐시라 같은 키에 다른 그림을 쓰면 옛것이 보인다.
 */
export async function saveEpisodeCover(
  episodeId: string,
  assetId: string,
  dataUrl: string,
): Promise<Buffer> {
  const encoded = /^data:image\/(?:jpeg|webp|png);base64,([A-Za-z0-9+/=]+)$/u
    .exec(dataUrl)
    ?.at(1)
  if (encoded === undefined) throw new AppError('E_VALIDATION')
  const image = await sharp(Buffer.from(encoded, 'base64'), {
    limitInputPixels: 40_000_000,
    animated: false,
  })
    .resize({
      width: COVER_WIDTH,
      height: COVER_HEIGHT,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: 82, effort: 4 })
    .toBuffer()
    .catch((error: unknown) => {
      throw new AppError('E_VALIDATION', { field: 'image' }, error)
    })
  const key = thumbKey(assetId, `cover-${randomUUID()}.webp`)
  await putObject({
    bucket: BUCKET.THUMBS,
    key,
    body: image,
    contentType: 'image/webp',
    cacheControl: IMMUTABLE_1Y,
  })
  await updateEpisode(episodeId, { thumbKey: key })
  return image
}
