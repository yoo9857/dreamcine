import { describe, expect, it } from 'vitest'

import { listTime, messageTime } from './format-time'

describe('메시지·알림의 시각', () => {
  it('서버와 브라우저가 같은 글자를 내도록 오전·오후를 직접 쓴다', () => {
    expect(messageTime('2027-01-02T00:54:00.000Z')).toBe('오전 9:54')
    expect(messageTime('2027-01-02T03:05:00.000Z')).toBe('오후 12:05')
    expect(messageTime('2027-01-01T15:00:00.000Z')).toBe('오전 12:00')
    expect(messageTime('2027-01-02T14:59:00.000Z')).toBe('오후 11:59')
  })

  it('오늘은 시각, 어제는 어제, 그 전은 날짜로 쓴다', () => {
    const now = new Date('2027-01-02T03:00:00.000Z')
    expect(listTime('2027-01-02T00:54:00.000Z', now)).toBe('오전 9:54')
    expect(listTime('2027-01-01T03:00:00.000Z', now)).toBe('어제')
    expect(listTime('2026-12-30T03:00:00.000Z', now)).toBe('2026. 12. 30')
  })
})
