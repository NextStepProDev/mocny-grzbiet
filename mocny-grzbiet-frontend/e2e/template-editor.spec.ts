import { test, expect } from '@playwright/test'
import { ADMIN, signInAs } from './support/session'

/**
 * A template is a whole training written out. The editor used to open as a narrow dialog with an
 * eight-line box, so the coach resized it every time; it now opens wide and tall.
 */
test.describe('Edytor szablonu', () => {
  for (const [name, width, height, minBox] of [
    ['komputer', 1280, 800, 380],
    ['telefon', 390, 844, 250],
  ] as const) {
    test(`otwiera się z dużym polem na opis (${name})`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await signInAs(page, ADMIN, { '/api/admin/training-templates': [] })
      await page.goto('/admin/szablony')

      await page.getByRole('button', { name: 'Dodaj szablon' }).click()
      const description = page.getByLabel('Treść')
      await expect(description).toBeVisible()

      const box = (await description.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(minBox)
      if (name === 'komputer') expect(box.width).toBeGreaterThanOrEqual(600)
    })
  }
})
