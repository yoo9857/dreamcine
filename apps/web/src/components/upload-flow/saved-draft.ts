import { TRANSCODE_STORAGE_KEY } from '@/src/hooks/use-upload'

import { EMPTY_DETAILS, type DetailsDraft } from './types'
import { titleFromFileName } from './video-file'

const KEY = 'ilog:upload-draft'

/** 쓰다 만 내용. 창을 닫았다 와도 다시 쓰지 않게 이 브라우저에만 둔다. */
export interface SavedDraft {
  readonly fileName: string
  readonly fileSize: number
  readonly draft: DetailsDraft
  readonly cover: string | null
  /** 이미 변환된 영상의 그림 주소. 보여주기만 하고 보내지 않는다. */
  readonly poster?: string | null
}

export function saveDraft(value: SavedDraft | null): void {
  try {
    if (value === null) window.localStorage.removeItem(KEY)
    else window.localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // 저장소가 막혔거나 꽉 찼다. 이어 쓰기만 안 될 뿐이다.
    return
  }
}

export function readDraft(): SavedDraft | null {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '')
    if (
      typeof value === 'object' &&
      value !== null &&
      'draft' in value &&
      typeof value.draft === 'object' &&
      value.draft !== null &&
      'tools' in value.draft &&
      Array.isArray(value.draft.tools) &&
      'tags' in value.draft &&
      Array.isArray(value.draft.tags)
    ) {
      return value as SavedDraft
    }
    return null
  } catch {
    return null
  }
}

/** 스튜디오에서 "이어서 쓰기" 를 눌렀다. 올리기 화면이 이 영상부터 연다. */
export function continueUpload(video: {
  readonly assetId: string
  readonly fileName: string
  readonly coverUrl: string | null
}): void {
  // 다른 영상에 쓰던 내용이 이 영상에 붙으면 안 된다.
  if (readDraft()?.fileName !== video.fileName) {
    saveDraft({
      fileName: video.fileName,
      fileSize: 0,
      draft: { ...EMPTY_DETAILS, title: titleFromFileName(video.fileName) },
      cover: null,
      poster: video.coverUrl,
    })
  }
  try {
    window.localStorage.setItem(TRANSCODE_STORAGE_KEY, video.assetId)
  } catch {
    return
  }
}
