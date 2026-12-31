import { expect, test, type Page } from '@playwright/test'

test.setTimeout(20_000)

const code = (page: Page) => page.locator('#try-code')
const status = (page: Page) => page.locator('#try-status')
const canvas = (page: Page) => page.locator('#try-stage canvas')

const picture = (page: Page) => canvas(page).evaluate((element: HTMLCanvasElement) => element.toDataURL())

const cornerColor = (page: Page) =>
  canvas(page).evaluate((element: HTMLCanvasElement) => [
    ...element.getContext('2d')!.getImageData(element.width - 2, 1, 1, 1).data.slice(0, 3),
  ])

async function expectMoving(page: Page): Promise<void> {
  const before = await picture(page)
  await expect.poll(() => picture(page)).not.toBe(before)
}

test.beforeEach(async ({ page }) => {
  await page.goto('#try')
  await canvas(page).scrollIntoViewIfNeeded()
})

test('every starting point runs', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const flow of ['waves', 'streamlines', 'trails']) {
    await page.locator('#try-preset').selectOption(flow)
    await expect(status(page)).toHaveText('')
    await expect(canvas(page)).toHaveCount(1)
    await expectMoving(page)
  }
  expect(errors).toEqual([])
})

test('the picture follows the code, and changes can be undone', async ({ page }) => {
  const original = await code(page).inputValue()
  await code(page).fill(original.replace('createFlowAnimation(canvas, {', "$&\n  background: '#ff0000',"))
  await expect.poll(() => cornerColor(page)).toEqual([255, 0, 0])
  await expect(canvas(page)).toHaveCount(1)

  await page.locator('#try-reset').click()
  await expect(code(page)).toHaveValue(original)
  await expect.poll(() => cornerColor(page)).toEqual([255, 255, 255])
})

test('code that does not work gives a message and keeps the old picture', async ({ page }) => {
  const original = await code(page).inputValue()
  const mistakes = [
    { broken: original.slice(0, -4), message: 'This code does not work yet' },
    { broken: original.replace('x: 2', 'x: speed'), message: 'speed is not defined' },
    { broken: original.replace('Math.sin(x / 40)', '"fast"'), message: 'must return two numbers' },
    { broken: 'let x = 1', message: 'must call createFlowAnimation' },
  ]
  for (const { broken, message } of mistakes) {
    await code(page).fill(broken)
    await expect(status(page)).toContainText(message)
    await expect(canvas(page)).toHaveCount(1)
    await expectMoving(page)
  }
  await code(page).fill(original)
  await expect(status(page)).toHaveText('')
})

test('a mistake that shows up later also gives a message', async ({ page }) => {
  const original = await code(page).inputValue()
  await code(page).fill(original.replace('({ x: 2, y: Math.sin(x / 40) })', '({ x: 2, y: x < 50 ? 0 : NaN })'))
  await expect(status(page)).toContainText('must return two numbers')
})

test('the editor animation can be paused', async ({ page }) => {
  await page.locator('#try-pause').click()
  await expect(page.locator('#try-pause')).toHaveText('Play animation')
  const frozen = await picture(page)
  await page.waitForTimeout(300)
  expect(await picture(page)).toBe(frozen)
})

test('the examples link to their own code', async ({ page }) => {
  for (const [example, flow] of [
    ['karman-streamlines', 'streamlines'],
    ['karman-trails', 'trails'],
  ]) {
    await page.goto(`examples/${example}/index.html`)
    await page.getByRole('link', { name: 'Change the code' }).click()
    await expect(page.locator('#try-preset')).toHaveValue(flow)
    await expect(code(page)).toHaveValue(/createVortexStreet/)
    await expect(canvas(page)).toBeInViewport()
  }
})
