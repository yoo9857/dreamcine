// @vitest-environment jsdom
/**
 * `patches/next@15.5.23.patch` 가 실제로 깔려 있는지 확인한다. 세 수정 모두 Next 16 에는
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
  readonly jsx: (type: unknown, props: object, key?: string) => unknown
}
interface ReactClient {
  readonly startTransition: (run: () => void) => void
}
interface ReactDomClient {
  readonly createRoot: (container: Element) => {
    readonly render: (node: unknown) => void
  }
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

/** 방문자는 production 파일을, `next dev` 는 development 파일을 받는다. */
const MODES = ['production', 'development'] as const

function loadReact(
  mode: (typeof MODES)[number],
): Jsx & ReactClient & ReactDomClient {
  vi.stubEnv('NODE_ENV', mode)
  for (const key of Object.keys(require.cache))
    if (key.replaceAll('\\', '/').includes('/next/dist/compiled/'))
      Reflect.deleteProperty(require.cache, key)
  const { jsx } = require('next/dist/compiled/react/jsx-runtime') as Jsx
  const { startTransition } = require('next/dist/compiled/react') as ReactClient
  const { createRoot, hydrateRoot } =
    require('next/dist/compiled/react-dom/client') as ReactDomClient
  return { jsx, startTransition, createRoot, hydrateRoot }
}

afterEach(() => {
  vi.unstubAllEnvs()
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
  it.each(MODES)('서버가 보낸 화면을 그대로 이어받는다 (%s)', async (mode) => {
    const { jsx, startTransition, hydrateRoot } = loadReact(mode)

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
    startTransition(() => {
      hydrateRoot(container, jsx('main', { children: late }), {
        onRecoverableError: (error) => problems.push(error),
      })
    })
    await wait(100)

    expect(problems).toEqual([])
    expect(container.querySelector('p')).toBe(served)
  })
})

describe('다음 화면을 그리는 도중에 데이터가 도착했을 때', () => {
  it.each(MODES)('도착한 화면으로 넘어간다 (%s)', async (mode) => {
    const { jsx, startTransition, createRoot } = loadReact(mode)
    const container = document.createElement('div')
    const root = createRoot(container)
    root.render(jsx('p', { children: '최신순' }))
    await wait(20)

    // 첫 조각이 멈춘 뒤, 다음 조각을 기다리기 시작하는 순간 데이터가 도착한다.
    // 이때 온 신호를 버리면 화면은 영영 '최신순'에 머문다.
    let arrived = false
    const pending = new Promise(() => undefined)
    const arrivesNow = {
      then: (resume: () => void) => {
        arrived = true
        resume()
      },
    }
    const Piece = ({
      row,
      text,
    }: {
      readonly row: object
      readonly text: string
    }): unknown => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- React 에 기다릴 것을 알리는 방법이다.
      if (!arrived) throw row
      return text
    }
    startTransition(() => {
      root.render(
        jsx('p', {
          children: [
            jsx(Piece, { row: pending, text: '인기' }, 'first'),
            jsx(Piece, { row: arrivesNow, text: '순' }, 'second'),
          ],
        }),
      )
    })
    await wait(100)

    expect(container.textContent).toBe('인기순')
  })
})
