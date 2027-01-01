// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { DiscoveryFooter } from './DiscoveryFooter'

afterEach(cleanup)

describe('DiscoveryFooter', () => {
  it('sends guests to sign in instead of another creator profile', () => {
    render(<DiscoveryFooter handle={null} />)
    expect(
      screen.getByRole('link', { name: '내 프로필' }).getAttribute('href'),
    ).toBe('/login?next=%2Faccount%23profile')
    expect(
      screen.getByRole('link', { name: '숏폼' }).getAttribute('href'),
    ).toBe('/works?format=short')
  })
  it('connects discovery, creator, account, and support destinations', () => {
    render(<DiscoveryFooter handle="hanbin" />)

    expect(
      screen.getByRole('contentinfo', { name: '드림픽소 푸터' }),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: '홈' }).getAttribute('href')).toBe(
      '/browse',
    )
    expect(
      screen.getByRole('link', { name: '내 프로필' }).getAttribute('href'),
    ).toBe('/u/hanbin')
    expect(
      screen.getByRole('link', { name: '프로필 관리' }).getAttribute('href'),
    ).toBe('/account#profile')
    expect(
      screen.getByRole('link', { name: '고객센터' }).getAttribute('href'),
    ).toContain('mailto:dreamfixo365@gmail.com?')
    expect(
      screen.getByRole('link', { name: /맨 위로/u }).getAttribute('href'),
    ).toBe('#discovery-top')
  })
})
