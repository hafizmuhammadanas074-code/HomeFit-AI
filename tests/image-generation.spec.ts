import { expect, test } from '@playwright/test'

test('Image Generation separates the sample generator and private photo editing', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/')
  await page.getByRole('link', { name: 'Image Generation', exact: true }).click()
  await expect(page).toHaveURL(/image-generation$/)
  await expect(page.getByRole('heading', { name: 'Generate a sample room', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Edit an uploaded photo', exact: true })).toBeVisible()
  await expect(page.getByText(/provider connection is still needed/)).toBeVisible()
  await page.getByRole('button', { name: 'Open free trial' }).click()
  await expect(page.getByText('Not available yet', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
})
