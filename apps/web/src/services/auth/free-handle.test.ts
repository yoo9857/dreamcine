import { HandleSchema } from '@aidream/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ findTaken: vi.fn() }))

vi.mock('@aidream/db', () => ({ findTakenHandles: mocks.findTaken }))

const { findFreeHandle } = await import('./free-handle')

beforeEach(() => {
  mocks.findTaken.mockReset()
  mocks.findTaken.mockResolvedValue([])
})

describe('findFreeHandle', () => {
  it('비어 있으면 원하는 아이디를 그대로 준다', async () => {
    expect(await findFreeHandle('ohhanbin')).toEqual({
      handle: 'ohhanbin',
      available: true,
    })
  })

  it('쓰이고 있으면 가장 작은 숫자를 붙인다', async () => {
    mocks.findTaken.mockResolvedValue(['ohhanbin', 'ohhanbin2'])
    expect(await findFreeHandle('ohhanbin')).toEqual({
      handle: 'ohhanbin3',
      available: false,
    })
  })

  it('숫자를 붙여도 20자를 넘지 않는다', async () => {
    const wanted = 'a'.repeat(20)
    mocks.findTaken.mockResolvedValue([wanted])
    expect((await findFreeHandle(wanted)).handle).toBe(`${'a'.repeat(19)}2`)
  })

  it('예약어와 빈 이름은 user 뒤에 숫자를 붙인다', async () => {
    for (const wanted of ['admin', '']) {
      const { handle, available } = await findFreeHandle(wanted)
      expect(handle).toMatch(/^user\d{4,5}$/u)
      expect(available).toBe(false)
    }
  })

  it('너무 짧은 이름도 쓸 수 있는 아이디가 된다', async () => {
    const { handle } = await findFreeHandle('a')
    expect(handle).toMatch(/^a\d{4,5}$/u)
    expect(HandleSchema.safeParse(handle).success).toBe(true)
  })

  it('후보가 모두 쓰이고 있어도 쓸 수 있는 값을 준다', async () => {
    mocks.findTaken.mockImplementation((handles: string[]) =>
      Promise.resolve(handles),
    )
    const { handle } = await findFreeHandle('ohhanbin')
    expect(HandleSchema.safeParse(handle).success).toBe(true)
  })
})
