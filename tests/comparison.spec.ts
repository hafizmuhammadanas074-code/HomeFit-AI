import { expect, test } from '@playwright/test'

test('Compare two demo plans without signing in, including mobile and model evidence', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Compare two example plans/ }).click()
  await expect(page).toHaveURL(/compare-plans$/)
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(2)
  await expect(cards.nth(0)).toContainText('Compact bedroom')
  await expect(cards.nth(1)).toContainText('Family living room')
  await expect(cards.nth(0)).toContainText('Extra storage')
  await expect(cards.nth(1)).toContainText('Pet friendly')
  expect(await cards.nth(1).getByText('Balanced estimate').count()).toBe(1)
  expect((await cards.nth(1).boundingBox())!.x).toBeGreaterThan((await cards.nth(0).boundingBox())!.x)
  await page.getByText('How the recommendation model was evaluated').click()
  await expect(page.getByText(/simulated preferences, not customer outcomes/i)).toBeVisible()
  await page.setViewportSize({ width: 320, height: 720 })
  expect((await cards.nth(1).boundingBox())!.y).toBeGreaterThan((await cards.nth(0).boundingBox())!.y)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
  await page.getByRole('link', { name: 'Open Image Generation' }).click()
  await expect(page).toHaveURL(/image-generation$/)
})
