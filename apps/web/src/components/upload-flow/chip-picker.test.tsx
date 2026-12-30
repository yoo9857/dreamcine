// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React, { useState, type ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { toolKey } from '@/src/lib/ai-disclosure'

import { ChipPicker } from './ChipPicker'

afterEach(cleanup)

function Picker({ max = 12 }: { readonly max?: number }): ReactNode {
  const [value, setValue] = useState<readonly string[]>([])
  return (
    <>
      <ChipPicker
        label="도구"
        groups={[
          { label: '영상', options: ['Kling', 'Veo'] },
          { label: '이미지', options: ['Nano Banana'] },
        ]}
        value={value}
        max={max}
        placeholder="다른 도구"
        clean={(text) => text.trim()}
        keyOf={toolKey}
        onChange={setValue}
      />
      <output>{value.join('|')}</output>
    </>
  )
}

const chosen = (): string | null => screen.getByRole('status').textContent
const field = (): HTMLElement =>
  screen.getByRole('textbox', { name: '다른 도구' })
const type = (text: string): void => {
  fireEvent.change(field(), { target: { value: text } })
}

describe('ChipPicker', () => {
  it('여러 개를 켜고 끈다', () => {
    render(<Picker />)
    fireEvent.click(screen.getByRole('button', { name: 'Veo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nano Banana' }))
    expect(chosen()).toBe('Veo|Nano Banana')
    fireEvent.click(screen.getByRole('button', { name: 'Veo' }))
    expect(chosen()).toBe('Nano Banana')
  })

  it('없는 도구를 적어 더하고, 다시 눌러 뺀다', () => {
    render(<Picker />)
    type('새 도구, 다른 것')
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(chosen()).toBe('새 도구|다른 것')
    fireEvent.click(screen.getByRole('button', { name: '새 도구 빼기' }))
    expect(chosen()).toBe('다른 것')
  })

  it('목록에 있는 이름을 적으면 그 버튼이 켜진다', () => {
    render(<Picker />)
    type('nanobanana')
    fireEvent.click(screen.getByRole('button', { name: '추가' }))
    expect(chosen()).toBe('Nano Banana')
    type('Nano banana')
    fireEvent.blur(field())
    expect(chosen()).toBe('Nano Banana')
  })

  it('한글을 조합하는 중의 Enter 는 더하지 않는다', () => {
    render(<Picker />)
    type('새 도')
    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true })
    expect(chosen()).toBe('')
  })

  it('가득 차면 고른 것을 빼는 것만 된다', () => {
    render(<Picker max={1} />)
    fireEvent.click(screen.getByRole('button', { name: 'Kling' }))
    expect(screen.getByRole('button', { name: 'Veo' })).toHaveProperty(
      'disabled',
      true,
    )
    expect(field()).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('button', { name: 'Kling' }))
    expect(chosen()).toBe('')
  })
})
