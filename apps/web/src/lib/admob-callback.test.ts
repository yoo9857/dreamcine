import { generateKeyPairSync, sign } from 'node:crypto'

import { AppError } from '@aidream/core'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { verifyAdCallback, type AdVerifierKey } from './admob-callback'

const { publicKey, privateKey } = generateKeyPairSync('ec', {
  namedCurve: 'P-256',
})
const KEY: AdVerifierKey = {
  keyId: 1234567890,
  pem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
}
const CONTENT =
  'ad_network=5450213213286189855&ad_unit=2747237135&reward_amount=50&reward_item=point&timestamp=1798675200000&transaction_id=18fa792de1bca816048293fc71035638&user_id=user_1'

function signed(content: string, sent = content, key = privateKey): string {
  const signature = sign('sha256', Buffer.from(content), key)
  return `${sent}&signature=${signature.toString('base64url')}&key_id=${String(KEY.keyId)}`
}

const dependencies = {
  fetchKeys: vi
    .fn<(refresh: boolean) => Promise<readonly AdVerifierKey[]>>()
    .mockResolvedValue([KEY]),
}

async function reasonOf(query: string, keys = dependencies): Promise<unknown> {
  try {
    await verifyAdCallback(query, keys)
  } catch (error: unknown) {
    if (!(error instanceof AppError)) throw error
    expect(error.code).toBe('E_VALIDATION')
    return error.detail?.reason
  }
  throw new Error('거절되지 않았다')
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('verifyAdCallback', () => {
  it('reads who watched what from the signed query', async () => {
    await expect(
      verifyAdCallback(signed(CONTENT), dependencies),
    ).resolves.toEqual({
      adUnit: '2747237135',
      transactionId: '18fa792de1bca816048293fc71035638',
      userId: 'user_1',
      rewardedAt: new Date(1798675200000),
    })
  })

  it('accepts a signature over the decoded query, as Google’s sample does', async () => {
    const decoded = CONTENT.replace('reward_item=point', 'reward_item=포인트 1')
    const sent = CONTENT.replace(
      'reward_item=point',
      `reward_item=${encodeURIComponent('포인트 1')}`,
    )
    const result = await verifyAdCallback(signed(decoded, sent), dependencies)
    expect(result.userId).toBe('user_1')
  })

  it('reads microseconds, the unit in Google’s example', async () => {
    const query = signed(CONTENT.replace('1798675200000', '1798675200000000'))
    const result = await verifyAdCallback(query, dependencies)
    expect(result.rewardedAt).toEqual(new Date(1798675200000))
  })

  it('leaves the member empty when the app sent none', async () => {
    const query = signed(CONTENT.replace('&user_id=user_1', ''))
    expect((await verifyAdCallback(query, dependencies)).userId).toBeNull()
  })

  it('rejects a changed member, a wrong key and broken text', async () => {
    const forged = signed(CONTENT).replace('user_id=user_1', 'user_id=user_2')
    expect(await reasonOf(forged)).toBe('ad-signature-invalid')
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey
    expect(await reasonOf(signed(CONTENT, CONTENT, other))).toBe(
      'ad-signature-invalid',
    )
    expect(await reasonOf(CONTENT)).toBe('ad-malformed')
    expect(await reasonOf('')).toBe('ad-malformed')
    expect(await reasonOf(`${signed(CONTENT)}&user_id=user_2`)).toBe(
      'ad-malformed',
    )
  })

  it('does not choose between two values of the same field', async () => {
    const query = signed(`custom_data=x&user_id=user_2&${CONTENT}`)
    expect(await reasonOf(query)).toBe('ad-field-repeated')
  })

  it('asks for fresh keys once when the key is unknown', async () => {
    const fetchKeys = vi
      .fn<(refresh: boolean) => Promise<readonly AdVerifierKey[]>>()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([KEY])
    await verifyAdCallback(signed(CONTENT), { fetchKeys })
    expect(fetchKeys.mock.calls).toEqual([[false], [true]])

    const never = { fetchKeys: vi.fn().mockResolvedValue([]) }
    expect(await reasonOf(signed(CONTENT), never)).toBe('ad-key-unknown')
  })

  it('keeps Google’s keys instead of asking every time', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(Response.json({ keys: [{ ...KEY, base64: 'x' }] })),
      )
    vi.stubGlobal('fetch', fetchMock)
    vi.resetModules()
    const fresh = await import('./admob-callback')
    await fresh.verifyAdCallback(signed(CONTENT))
    await fresh.verifyAdCallback(signed(CONTENT))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('fails loudly, so Google retries, when the keys cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    vi.resetModules()
    const fresh = await import('./admob-callback')
    await expect(fresh.verifyAdCallback(signed(CONTENT))).rejects.toMatchObject(
      { code: 'E_INTERNAL' },
    )
  })
})
