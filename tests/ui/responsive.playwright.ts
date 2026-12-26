import fs from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const PASSWORD_FILE =
  '/private/var/folders/w5/5lmjqkcs5w17l3dxzf1dmtnm0000gn/T/opencode/admin_password.txt'
const SHOT_DIR = '/Users/bijjalasrisai/Dev/qa-reports/screenshots'

const pages = [
  { label: 'dashboard', path: '/dashboard/accounts' },
  { label: 'stock-overview', path: '/dashboard/stores/stock' },
  { label: 'stock-outward', path: '/dashboard/stores/outward' },
  { label: 'admissions', path: '/dashboard/academic/admissions' },
  { label: 'student-expenses', path: '/dashboard/student-expenses' },
]

async function login(page: Page) {
  const password = fs.readFileSync(PASSWORD_FILE, 'utf8').trim()
  await page.goto('/login')
  await page.getByLabel('Email Address').fill('qa-admin@intelliattend.local')
  await page.locator('input[type="password"]').fill(password)
  await page.getByRole('button', { name: 'Sign In' }).click()
  await expect(page).not.toHaveURL(/\/login$/)
}

for (const width of [375, 768, 1280]) {
  test.describe(`responsive @ ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    for (const target of pages) {
      test(`${target.label} has no horizontal overflow`, async ({ page }, testInfo) => {
        await login(page)
        await page.goto(target.path)
        await page.waitForLoadState('networkidle')

        const metrics = await page.evaluate(() => ({
          innerWidth: window.innerWidth,
          docScrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth,
        }))
        expect(
          metrics.docScrollWidth,
          `${target.label} document scrollWidth exceeds viewport`,
        ).toBeLessThanOrEqual(metrics.innerWidth + 2)

        fs.mkdirSync(SHOT_DIR, { recursive: true })
        await page.screenshot({
          path: `${SHOT_DIR}/${target.label}-${width}.png`,
          fullPage: false,
        })
        void testInfo
      })
    }
  })
}
