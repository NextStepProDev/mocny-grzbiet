import { test, expect, type Page } from '@playwright/test'
import { ADMIN, ATHLETE, STATS, signInAs, stubApi } from './support/session'

/**
 * iOS Safari zooms into a field whose text is under 16px as soon as it is focused, and stays zoomed:
 * tapping the comment box in the training calendar (text-sm, 14px) cut off part of the screen.
 * The partner search had text-sm too, and any field inherits a smaller size from its container
 * (preflight gives fields `font: inherit`). index.css lifts every field to 16px on touch screens; this
 * spec checks that on a touch phone no field on the scanned screens is smaller, and that the desktop
 * keeps its compact fields.
 *
 * WebKit is not installed in CI, so this measures in Chromium with touch emulated: the zoom itself
 * is Safari's, but its trigger is the computed font size, which is the same in both.
 */

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }

const today = new Date().toISOString().slice(0, 10)

/** Font sizes of every visible field on the page, plus a text-sm and a text-xs one added here. */
async function fieldSizes(page: Page) {
  return page.evaluate(() => {
    // Fields that live in dialogs (the comment box) are not on the page until opened; the rule is
    // global, so a field with the same utilities stands in for them.
    for (const cls of ['text-sm', 'text-xs']) {
      const probe = document.createElement('textarea')
      probe.className = cls
      probe.dataset.probe = cls
      document.body.append(probe)
    }
    return [...document.querySelectorAll<HTMLElement>('input, textarea, select')]
      .filter(el => el.offsetParent !== null || el.dataset.probe)
      .map(el => ({
        probe: Boolean(el.dataset.probe),
        // || not ??: a field without an id has id "", which ?? would keep.
        field: el.dataset.probe || el.id || el.getAttribute('name') || el.tagName,
        size: parseFloat(getComputedStyle(el).fontSize),
      }))
  })
}

test.describe('Pola na telefonie nie powiększają strony (iOS)', () => {
  test.use(PHONE)

  const screens: { path: string, user?: typeof ADMIN | typeof ATHLETE, api?: Record<string, unknown> }[] = [
    { path: '/logowanie' },
    { path: '/settings', user: ATHLETE },
    {
      path: '/moje-konto/plan-treningowy', user: ATHLETE, api: {
        '/api/user/my-training/stats': STATS,
        '/api/user/my-training/calendar': { from: today, to: today, trainings: [], deletions: [], daysOff: [] },
      },
    },
    {
      path: '/admin/uzytkownicy', user: ADMIN, api: {
        '/api/admin/users': { content: [], page: 0, size: 50, totalElements: 0, totalPages: 0 },
        '/api/admin/invitations': [],
      },
    },
  ]

  for (const { path, user, api } of screens) {
    test(path, async ({ page }) => {
      await (user ? signInAs(page, user, api) : stubApi(page))
      await page.goto(path)
      await expect(page.locator('main h1').first()).toBeVisible()
      const sizes = await fieldSizes(page)
      // The two stand-ins are always there, so an empty scan cannot pass for a clean one.
      expect(sizes.filter(s => s.probe).map(s => s.size)).toEqual([16, 16])
      expect(sizes.filter(s => s.size < 16)).toEqual([])
    })
  }
})

test('komputer zostaje przy mniejszych polach', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await stubApi(page)
  await page.goto('/logowanie')
  await expect(page.locator('main h1').first()).toBeVisible()
  const sizes = await fieldSizes(page)
  expect(sizes.find(s => s.field === 'text-sm')?.size).toBe(14)
  expect(sizes.find(s => s.field === 'text-xs')?.size).toBe(12)
})
