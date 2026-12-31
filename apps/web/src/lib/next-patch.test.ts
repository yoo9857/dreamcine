// @vitest-environment jsdom
/**
 * `patches/next@15.5.23.patch` 가 실제로 깔려 있는지 확인한다. 두 수정 모두 Next 16 에는
 * 있고 15.5 에는 없다. 이 시험이 깨지면 패치가 빠진 것이므로 배포하지 않는다.
 */
import { createRequire } from 'node:module'
import { Socket } from 'node:net'
import { resolve } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(import.meta.url)

interface ImageOptimizer {
  readonly fetchInternalImage: (
    href: string,
    req: { method: string; socket: Socket },
    res: object,
    maximumResponseBody: number | undefined,
    handle: (req: object, res: object) => Promise<void>,
  ) => Promise<{ readonly buffer: Buffer }>
}
interface StaticFiles {
  readonly serveStatic: (
    req: object,
    res: object,
    path: string,
  ) => Promise<void>
}
interface Jsx {
  readonly jsx: (type: unknown, props: object) => unknown
}
interface ReactClient {
  readonly startTransition: (run: () => void) => void
}
interface ReactDomClient {
  readonly hydrateRoot: (
    container: Element,
    node: unknown,
    options: { onRecoverableError: (error: unknown) => void },
  ) => object
}

const wait = (ms: number): Promise<null> =>
  new Promise((done) => {
    setTimeout(() => {
      done(null)
    }, ms)
  })

describe('그림을 처음 요청한 방문자가 도중에 나갔을 때', () => {
  it('그림을 끝까지 읽어, 다음 방문자가 기다리다 멈추지 않는다', async () => {
    const optimizer =
      require('next/dist/server/image-optimizer') as ImageOptimizer
    const files = require('next/dist/server/serve-static') as StaticFiles
    const path = resolve(__dirname, '../../public/brand/help-mascot.png')
    const gone = new Socket()
    gone.destroy()

    const image = await Promise.race([
      optimizer.fetchInternalImage(
        '/brand/help-mascot.png',
        { method: 'GET', socket: gone },
        {},
        undefined,
        (req, res) => {
          void files.serveStatic(req, res, path)
          return Promise.resolve()
        },
      ),
      wait(3000),
    ])

    expect(image?.buffer.byteLength ?? 0).toBeGreaterThan(0)
  })
})

describe('화면 데이터가 조금 늦게 도착했을 때', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  // 방문자는 production 파일을, `next dev` 는 development 파일을 받는다.
  it.each(['production', 'development'])(
    '서버가 보낸 화면을 그대로 이어받는다 (%s)',
    async (mode) => {
      vi.stubEnv('NODE_ENV', mode)
      for (const key of Object.keys(require.cache))
        if (key.replaceAll('\\', '/').includes('/next/dist/compiled/'))
          Reflect.deleteProperty(require.cache, key)
      const { jsx } = require('next/dist/compiled/react/jsx-runtime') as Jsx
      const react = require('next/dist/compiled/react') as ReactClient
      const reactDom =
        require('next/dist/compiled/react-dom/client') as ReactDomClient

      const container = document.createElement('div')
      container.innerHTML = '<main><p>작품</p></main>'
      document.body.append(container)
      const served = container.querySelector('p')

      // RSC 가 보내는 "아직 도착하지 않은 조각"과 같은 모양이다. React 가 한 번
      // 멈췄다가, 조각이 도착하면 같은 자리를 다시 그린다.
      const row: Promise<void> & { status?: string } = wait(5).then(() => {
        row.status = 'fulfilled'
      })
      row.status = 'pending'
      const late = {
        $$typeof: Symbol.for('react.lazy'),
        _payload: null,
        _init: () => {
          // eslint-disable-next-line @typescript-eslint/only-throw-error -- React 의 지연 조각은 Promise 를 던진다.
          if (row.status !== 'fulfilled') throw row
          return jsx('p', { children: '작품' })
        },
      }
      const problems: unknown[] = []
      // Next 도 화면을 이어받을 때 전환(transition)으로 시작한다.
      react.startTransition(() => {
        reactDom.hydrateRoot(container, jsx('main', { children: late }), {
          onRecoverableError: (error) => problems.push(error),
        })
      })
      await wait(100)

      expect(problems).toEqual([])
      expect(container.querySelector('p')).toBe(served)
    },
  )
})
