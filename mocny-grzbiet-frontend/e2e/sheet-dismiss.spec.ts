import { test, expect, type Page } from '@playwright/test'
import { ADMIN, signInAs } from './support/session'

/**
 * On a phone a dialog is a bottom sheet with a grab handle, and pulling its header down closes it.
 * Driven with real touch events (CDP): jsdom in the unit tests has no layout or pointer capture.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

async function pullHeader(page: Page, dy: number) {
  const header = page.getByRole('dialog').getByRole('heading', { name: 'Nowy szablon' })
  const box = (await header.boundingBox())!
  const x = box.x + 20
  const y = box.y + box.height / 2
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= 8; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + (dy * step) / 8 }] })
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test.describe('Panel od dołu na telefonie', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, ADMIN, { '/api/admin/training-templates': [] })
    await page.goto('/admin/szablony')
    await page.getByRole('button', { name: 'Dodaj szablon' }).tap()
    await expect(page.getByRole('dialog')).toBeVisible()
    // Let the slide-in finish before measuring the header.
    await page.waitForTimeout(600)
  })

  test('ściągnięty w dół zamyka się', async ({ page }) => {
    await pullHeader(page, 200)
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('lekko pociągnięty wraca na miejsce', async ({ page }) => {
    await pullHeader(page, 40)
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect.poll(() => page.getByRole('dialog').evaluate(el => getComputedStyle(el).translate)).toMatch(/^(none|0px)$/)
  })
})
