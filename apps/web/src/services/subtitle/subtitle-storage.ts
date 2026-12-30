import { cuesToVtt, type SubtitleCue } from '@aidream/core'
import { BUCKET, IMMUTABLE_1Y, putObject, subtitleKey } from '@aidream/storage'
import { randomUUID } from 'node:crypto'

/** 자막 파일을 올리고 그 키를 돌려준다. 고칠 때마다 새 키다. */
export async function storeSubtitle(
  assetId: string,
  language: string,
  cues: readonly SubtitleCue[],
): Promise<string> {
  const key = subtitleKey(assetId, language, randomUUID())
  await putObject({
    bucket: BUCKET.HLS,
    key,
    body: Buffer.from(cuesToVtt(cues), 'utf8'),
    contentType: 'text/vtt; charset=utf-8',
    cacheControl: IMMUTABLE_1Y,
  })
  return key
}
