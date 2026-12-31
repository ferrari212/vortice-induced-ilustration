import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'

const LIBRARY = 'http://localhost:4173/vortice-induced-ilustration/lib/v1/vortex-flow.js'

test.setTimeout(15_000)

// Another website, on a server of its own. A page faked with page.route() would not do: browsers do not let
// such a page load files from this computer
let otherWebsite: Server
let html = ''

test.beforeEach(async () => {
  otherWebsite = createServer((_, response) => {
    response.setHeader('Content-Type', 'text/html')
    response.end(`<!doctype html><title>Other website</title>${html}`)
  })
  await new Promise<void>((done) => otherWebsite.listen(0, 'localhost', done))
})

test.afterEach(() => {
  otherWebsite.closeAllConnections()
  otherWebsite.close()
})

const address = () => `http://localhost:${(otherWebsite.address() as AddressInfo).port}/`

test('another website can load the library from its public address', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  // The settings that shiptodata.com uses
  html = `
        <div style="width: 520px; height: 320px"><canvas style="width: 100%; height: 100%; display: block"></canvas></div>
        <script type="module">
          const { createVortexStreet } = await import('${LIBRARY}')
          window.states = []
          window.animation = createVortexStreet(document.querySelector('canvas'), {
            radius: ({ width }) => Math.min(28, width * 0.065),
            freeStream: 1,
            seeding: 'domain',
            particleCount: ({ width }) => Math.min(240, width * 0.5),
            colors: ['#A60D0D'],
            background: '#DCE8F2',
            fade: 0.05,
            obstacleColor: '#011C40',
            onStateChange: (state) => window.states.push(state),
          })
        </script>`
  await page.goto(address())
  await page.waitForFunction(() => 'animation' in window)
  const read = <T>(expression: string) => page.evaluate(expression) as Promise<T>

  expect(await read('animation.running')).toBe(true)
  await read('animation.pause()')
  expect(await read('animation.running')).toBe(false)
  await read('animation.toggle()')
  expect(await read('states')).toEqual([
    { paused: false, running: true },
    { paused: true, running: false },
    { paused: false, running: true },
  ])
  await read('animation.destroy()')
  await read('animation.play()')
  expect(await read('animation.running')).toBe(false)
  expect(errors).toEqual([])
})

test('a canvas without a size in CSS does not grow', async ({ page }) => {
  html = `
        <canvas width="400" height="200"></canvas>
        <script type="module">
          const { createVortexStreet } = await import('${LIBRARY}')
          window.animation = createVortexStreet(document.querySelector('canvas'), { pixelRatio: 2 })
        </script>`
  await page.goto(address())
  await page.waitForFunction(() => 'animation' in window)
  await page.waitForTimeout(300)
  const size = await page
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => [canvas.clientWidth, canvas.clientHeight, canvas.width, canvas.height])
  expect(size).toEqual([400, 200, 800, 400])
})

test('the README code for points with a known velocity works as written', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const readme = readFileSync('README.md', 'utf8').replaceAll('\r\n', '\n')
  const code = [...readme.matchAll(/```js\n([\s\S]*?)```/g)].map(([, block]) => block).find((block) => block.includes('PointField('))
  expect(code).toBeDefined()
  html = `
        <canvas style="width: 640px; height: 160px"></canvas>
        <script type="module">
          const canvas = document.querySelector('canvas')
          ${code!.replace(/'https:[^']+'/, `'${LIBRARY}'`)}
        </script>`
  await page.goto(address())
  const painted = () =>
    page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
      let count = 0
      for (let i = 0; i < data.length; i += 4) if (data[i] < 200) count++
      return count
    })
  await expect.poll(painted).toBeGreaterThan(300)
  expect(errors).toEqual([])
})
