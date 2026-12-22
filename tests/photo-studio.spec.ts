import { expect, test } from '@playwright/test'
test('Photo Studio measures the sample and supports keyboard preview without using the guest quota', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  let calls = 0
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/api/ai-trial') calls++
  })
  await page.goto('/photo-studio')
  await expect(page.getByRole('heading', { name: 'Room Photo Studio' })).toBeVisible()
  const palette = page.getByRole('list', { name: 'Measured palette' })
  await expect(palette.getByRole('listitem')).toHaveCount(5)
  await expect(palette.getByRole('listitem').first()).toContainText(/#[0-9A-F]{6}/)
  const slider = page.getByRole('slider', { name: 'Warm treatment coverage' })
  await slider.press('Home')
  await expect(slider).toHaveAttribute('aria-valuetext', '0% warm treatment')
  await slider.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', '100% warm treatment')
  await expect(page.locator('#ai-trial').getByRole('button', { name: 'Open free trial' })).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
  expect(calls).toBe(0)
})

test('photo recommendations respond to the selected task and the uploaded pixels', async ({ page }) => {
  await page.goto('/photo-studio')
  const recommendations = page.getByRole('region', { name: 'Recommended for your task' })
  await recommendations.getByLabel('What are you working on?').selectOption('storage')
  await expect(recommendations).toContainText('Measure the available width and depth')
  await recommendations.getByLabel('What are you working on?').selectOption('brighten')
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 8
    canvas.getContext('2d')!.fillRect(0, 0, 8, 8)
    return canvas.toDataURL().split(',')[1]
  })
  await page.getByLabel('Choose a photo (optional)').setInputFiles({
    name: 'dark.png',
    mimeType: 'image/png',
    buffer: Buffer.from(image, 'base64'),
  })
  await expect(recommendations).toContainText('This photo has a lot of dark tones')
})
