import { expect, test, type Page } from '@playwright/test'

const MOCK_UP = 'It is not a simulation result.'
const SIMULATION = 'The flow is a simulation: the Stokes equations solved with FEAScript'

const pages = [
  { path: '', note: MOCK_UP },
  { path: 'examples/karman-streamlines/index.html', note: MOCK_UP },
  { path: 'examples/karman-trails/index.html', note: MOCK_UP },
  { path: 'examples/creeping-flow-pillars/index.html', note: SIMULATION },
]

const pauseButton = '#pause'

/** Collects everything that goes wrong on a page: script errors, failed requests and missing files. */
function watchProblems(page: Page): string[] {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.on('requestfailed', (request) => problems.push(`${request.url()} failed`))
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`)
  })
  return problems
}

/** The main canvas of a page. The landing page has a second one, in the live editor. */
const mainCanvas = (page: Page) => page.locator('canvas').first()

const picture = (page: Page) => mainCanvas(page).evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())

/** The part of the canvas that differs from its corner colour. */
const paintedPart = (page: Page) =>
  mainCanvas(page).evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    let painted = 0
    for (let i = 0; i < data.length; i += 4) {
      if (Math.abs(data[i] - data[0]) + Math.abs(data[i + 1] - data[1]) + Math.abs(data[i + 2] - data[2]) > 40) painted++
    }
    return painted / (data.length / 4)
  })

const isRunning = (page: Page) => page.locator(pauseButton).getAttribute('data-running')

for (const { path, note } of pages) {
  test(`${path || 'landing page'} loads, says where its data comes from, and moves`, async ({ page }) => {
    const problems = watchProblems(page)
    await page.goto(path)
    await expect(page.locator(pauseButton)).toBeEnabled({ timeout: 30_000 })
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('main')).toContainText(note)
    await expect(page.locator('main .author')).toContainText('Felipe Ferrari')

    const first = await picture(page)
    await page.waitForTimeout(300)
    expect(await picture(page)).not.toBe(first)

    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 800 })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(overflow, `${width} px wide`).toBeLessThanOrEqual(0)
    }
    expect(problems).toEqual([])
  })
}

test('the pause button freezes the picture and starts it again', async ({ page }) => {
  await page.goto('examples/karman-streamlines/index.html')
  await page.locator(pauseButton).click()
  await expect(page.locator(pauseButton)).toHaveText('Play animation')
  const frozen = await picture(page)
  await page.waitForTimeout(300)
  expect(await picture(page)).toBe(frozen)

  await page.locator(pauseButton).click()
  await expect(page.locator(pauseButton)).toHaveText('Pause animation')
  await page.waitForTimeout(300)
  expect(await picture(page)).not.toBe(frozen)
})

test('the animation stops while it is off screen', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 })
  await page.goto('')
  await expect.poll(() => isRunning(page)).toBe('true')
  await page.locator('footer').scrollIntoViewIfNeeded()
  await expect.poll(() => isRunning(page)).toBe('false')
  await expect(page.locator(pauseButton)).toHaveText('Pause animation')
  await mainCanvas(page).scrollIntoViewIfNeeded()
  await expect.poll(() => isRunning(page)).toBe('true')
})

test('visitors who ask for less motion get a still picture with particles', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('')
  await expect(page.locator(pauseButton)).toHaveText('Play animation')
  // The cylinder alone covers less than 1.5 % of the canvas
  expect(await paintedPart(page)).toBeGreaterThan(0.02)
  const still = await picture(page)
  await page.waitForTimeout(300)
  expect(await picture(page)).toBe(still)
})

test('the canvas follows the window size, also while paused', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 700 })
  await page.goto('examples/karman-streamlines/index.html')
  const canvasWidth = () => mainCanvas(page).evaluate((canvas: HTMLCanvasElement) => canvas.width)
  await expect.poll(canvasWidth).toBe(1200)
  await page.setViewportSize({ width: 700, height: 700 })
  await expect.poll(canvasWidth).toBe(700)
  await page.locator(pauseButton).click()
  await page.setViewportSize({ width: 900, height: 700 })
  await expect.poll(canvasWidth).toBe(900)
  expect(await paintedPart(page)).toBeGreaterThan(0.005)
  await expect(page.locator(pauseButton)).toHaveText('Play animation')
})

test('the notes of the vortex examples do not cover the cylinder', async ({ page }) => {
  for (const example of ['karman-streamlines', 'karman-trails']) {
    await page.goto(`examples/${example}/index.html`)
    for (const [width, height] of [
      [1920, 900],
      [1280, 650],
      [844, 390],
      [390, 667],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height })
      const panel = (await page.locator('.panel').boundingBox())!
      const canvas = (await mainCanvas(page).boundingBox())!
      const cylinder = { x: canvas.x + canvas.width / 4, y: canvas.y + canvas.height / 2, radius: canvas.width / 32 }
      const isClear =
        panel.x > cylinder.x + cylinder.radius ||
        panel.y > cylinder.y + cylinder.radius ||
        panel.y + panel.height < cylinder.y - cylinder.radius
      expect(isClear, `${example} at ${width} x ${height}`).toBe(true)
    }
  }
})

test('the creeping-flow page says so when the solver cannot start', async ({ page }) => {
  await page.route('**/*.msh', (route) => route.abort())
  await page.goto('examples/creeping-flow-pillars/index.html')
  await expect(page.locator('#status')).toContainText('could not be computed')
  await expect(page.locator(pauseButton)).toBeDisabled()
  await expect(page.locator('#solver-view')).toBeHidden()

  // Once the mesh can be loaded, the button is enough to recover
  await page.unroute('**/*.msh')
  await page.locator('#run-again').click()
  await expect(page.locator('#status')).toContainText('Solved in your browser', { timeout: 30_000 })
  await expect(page.locator(pauseButton)).toBeEnabled()
})

test('the simulation can be run again, also while paused', async ({ page }) => {
  await page.goto('examples/creeping-flow-pillars/index.html')
  const runAgain = page.locator('#run-again')
  await expect(runAgain).toBeDisabled()
  await expect(runAgain).toBeEnabled({ timeout: 30_000 })
  await page.locator('#colors').selectOption('viridis')
  await page.locator(pauseButton).click()

  await runAgain.click()
  await expect(page.locator('#solver-view')).toBeVisible()
  await expect(page.locator('#solver-view')).toHaveCSS('opacity', '1')
  await expect(runAgain).toBeDisabled()
  await expect(page.locator(pauseButton)).toBeDisabled()
  await expect(page.locator('#status')).toContainText('Step 2 of 3')
  // Another colour scale does not bring the old flow back
  await page.locator('#colors').selectOption('heat')
  await expect(page.locator(pauseButton)).toBeDisabled()

  await expect(runAgain).toBeEnabled({ timeout: 30_000 })
  await expect(page.locator('#solver-view')).toBeHidden()
  await expect(page.locator('#colors')).toHaveValue('heat')
  await expect(page.locator(pauseButton)).toHaveText('Pause animation')
  const first = await picture(page)
  await expect.poll(() => picture(page)).not.toBe(first)
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the creeping-flow page shows the solver at work, with motion setting ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await page.goto('examples/creeping-flow-pillars/index.html')
    const view = page.locator('#solver-view')
    const meshLines = () =>
      view.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
        const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
        let blue = 0
        for (let i = 0; i < data.length; i += 4) if (data[i] < 150) blue++
        return blue / (data.length / 4)
      })
    const sweepPosition = () => view.locator('.sweep').evaluate((element) => getComputedStyle(element).transform)

    await expect(page.locator('#status')).toContainText('Step 2 of 3')
    expect(await meshLines()).toBeGreaterThan(0.03)
    await expect(view.locator('.sweep')).toBeVisible({ visible: reducedMotion === 'no-preference' })
    const first = await sweepPosition()
    await page.waitForTimeout(200)
    expect((await sweepPosition()) !== first).toBe(reducedMotion === 'no-preference')

    await expect(page.locator('#status')).toContainText('Step 3 of 3', { timeout: 30_000 })
    await expect(view.locator('.sweep')).toBeHidden()
    await expect(page.locator('#status')).toContainText('Solved in your browser')
    await expect(view).toBeHidden()
  })
}

test('each colour scale changes the picture and the legend, also while paused', async ({ page }) => {
  await page.goto('examples/creeping-flow-pillars/index.html')
  await expect(page.locator(pauseButton)).toBeEnabled({ timeout: 30_000 })
  const colors = page.locator('#colors')
  const names = await colors.locator('option').evaluateAll((all) => all.map((option) => (option as HTMLOptionElement).value))
  expect(names.slice(0, 2)).toEqual(['blue', 'greenToRed'])
  const legend = () => page.locator('#gradient').evaluate((element: HTMLElement) => element.style.background)
  const cornerColor = () =>
    mainCanvas(page).evaluate((canvas: HTMLCanvasElement) => [...canvas.getContext('2d')!.getImageData(0, 0, 1, 1).data])

  const legends = new Set<string>()
  for (const name of names) {
    await colors.selectOption(name)
    await expect(page.locator(pauseButton)).toHaveText('Pause animation')
    legends.add(await legend())
    expect(await paintedPart(page), name).toBeGreaterThan(0.05)
  }
  expect(legends.size).toBe(names.length)

  // Paused: the new colours show at once, and nothing starts to move
  await colors.selectOption('blue')
  await page.locator(pauseButton).click()
  const light = await cornerColor()
  await colors.selectOption('heat')
  expect(Math.max(...(await cornerColor()).slice(0, 3))).toBeLessThan(Math.min(...light.slice(0, 3)))
  await expect(page.locator(pauseButton)).toHaveText('Play animation')
  const still = await picture(page)
  await page.waitForTimeout(300)
  expect(await picture(page)).toBe(still)

  // The button controls the new animation only
  await page.locator(pauseButton).click()
  await expect(page.locator(pauseButton)).toHaveText('Pause animation')
  await expect.poll(() => picture(page)).not.toBe(still)
})

test('every link to a page of this site works', async ({ page, request }) => {
  await page.goto('')
  const links = await page.locator('a').evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href))
  const own = links.filter((link) => link.startsWith('http://localhost:4173/'))
  expect(own.length).toBeGreaterThanOrEqual(4)
  for (const link of own) expect((await request.get(link)).status(), link).toBe(200)
})
