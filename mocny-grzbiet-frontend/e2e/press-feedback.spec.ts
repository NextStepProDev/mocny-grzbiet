import { test, expect, type Locator } from '@playwright/test'
import { stubApi } from './support/session'

/**
 * The app-wide press feel (utils/pressFeedback) in a real browser: jsdom has no Web Animations, so
 * the unit tests only see that an animation was asked for, not that the control actually moves.
 */

const scaleOf = (locator: Locator) =>
  locator.evaluate(el => Number(getComputedStyle(el).scale === 'none' ? 1 : getComputedStyle(el).scale))

test.describe('Kliknięcie', () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page)
    await page.goto('/logowanie')
  })

  test('przycisk zapada się pod palcem i wraca do rozmiaru', async ({ page }) => {
    const button = page.getByRole('button', { name: /Zaloguj/ })
    const box = (await button.boundingBox())!

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect.poll(() => scaleOf(button)).toBeLessThan(1)

    await page.mouse.up()
    await expect.poll(() => scaleOf(button)).toBe(1)
  })

  test('przy „ogranicz ruch” nic się nie rusza', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const button = page.getByRole('button', { name: /Zaloguj/ })
    const box = (await button.boundingBox())!

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(200)
    expect(await scaleOf(button)).toBe(1)
    await page.mouse.up()
  })
})
