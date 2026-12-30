import { SUBTITLE_CHECKS, type SubtitleCue } from '@aidream/core'
import { z } from 'zod'

/** 아직 비어 있거나 겹치는 문장도 그대로 돌려줘야 하므로 저장 규칙보다 느슨하다. */
const KeptSchema = z.object({
  version: z.number().int(),
  cues: z.array(
    z.object({
      startMs: z.number(),
      endMs: z.number(),
      text: z.string(),
      check: z.enum(SUBTITLE_CHECKS).optional(),
    }),
  ),
})

export interface KeptDraft {
  readonly version: number
  readonly cues: readonly SubtitleCue[]
}

export function keepKey(episodeId: string, language: string): string {
  return `aidream.subtitle-draft.${episodeId}.${language}`
}

/** 그 사이 자막이 다시 만들어졌으면 옛 문장을 덮어쓰지 않고 버린다. */
export function readKept(
  key: string,
  version: number,
): readonly SubtitleCue[] | null {
  try {
    const kept = KeptSchema.parse(
      JSON.parse(localStorage.getItem(key) ?? 'null'),
    )
    return kept.version === version ? kept.cues : null
  } catch {
    return null
  }
}

/** 저장 공간이 없거나 막혀 있어도 고치기는 계속돼야 한다. */
export function writeKept(key: string, draft: KeptDraft): void {
  try {
    localStorage.setItem(key, JSON.stringify(draft))
  } catch {
    return
  }
}

export function dropKept(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    return
  }
}
