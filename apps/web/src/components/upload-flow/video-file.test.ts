import { describe, expect, it } from 'vitest'

import { hasSoundTrack, titleFromFileName, withVideoType } from './video-file'

function box(type: string, body: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(8 + body.length)
  new DataView(bytes.buffer).setUint32(0, bytes.length)
  bytes.set(new TextEncoder().encode(type + body), 4)
  return bytes
}

describe('titleFromFileName', () => {
  it.each([
    ['붉은 용의 밤.mp4', '붉은 용의 밤'],
    ['red_dragon__night.mov', 'red dragon night'],
    ['IMG_2041.mov', ''],
    ['20261230_121314.mp4', ''],
    ['output (3).mp4', ''],
    ['3f2a9c1e8b7d4a60b1c2d3e4f5a6b7c8.mp4', ''],
  ])('%s → %s', (fileName, title) => {
    expect(titleFromFileName(fileName)).toBe(title)
  })
})

describe('withVideoType', () => {
  it('형식이 비어 있으면 확장자로 채운다', () => {
    expect(withVideoType(new File(['x'], 'a.mkv')).type).toBe(
      'video/x-matroska',
    )
  })

  it('영상이 아닌 파일은 그대로 둔다', () => {
    const file = new File(['x'], 'a.txt', { type: 'text/plain' })
    expect(withVideoType(file)).toBe(file)
  })
})

describe('hasSoundTrack', () => {
  it('목차가 앞에 있든 뒤에 있든 소리 트랙을 찾는다', async () => {
    const start = box('ftyp', 'isom0000')
    const data = box('mdat', '0123456789abcdef')
    const index = box('moov', 'trak hdlr vide trak hdlr soun')
    await expect(hasSoundTrack(new Blob([start, index, data]))).resolves.toBe(
      true,
    )
    await expect(hasSoundTrack(new Blob([start, data, index]))).resolves.toBe(
      true,
    )
  })

  it('소리 트랙이 없으면 false 다', async () => {
    await expect(
      hasSoundTrack(new Blob([box('moov', 'trak hdlr vide 0000')])),
    ).resolves.toBe(false)
  })

  it('목차를 못 찾으면 판정하지 않는다', async () => {
    await expect(
      hasSoundTrack(new Blob(['\u001aE\u00df\u00a3 webm bytes go here'])),
    ).resolves.toBeNull()
  })
})
