import { expect, test } from '@playwright/test'

const sofa = {
  id: '10000000-0000-4000-8000-000000000001',
  name: 'Noor linen sofa',
  category: 'Sofa',
  material: 'Linen',
  price: 10000,
  rooms: ['Living room'],
  styles: ['Contemporary'],
}
const table = {
  id: '10000000-0000-4000-8000-000000000002',
  name: 'Mehr coffee table',
  category: 'Table',
  material: 'Oak',
  price: 3000,
  rooms: ['Living room'],
  styles: ['Contemporary'],
}

test('Public studio has no demo accounts and puts the free image tools first', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'See what your room could be.' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Generate or edit a room image' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try demo', exact: true })).toHaveCount(0)
  await expect(page.getByText('Live AI is subject to free-tier limits.', { exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
  await page.goto('/showcase')
  await expect(page).toHaveURL(/\/$/)
  const result = await page.request.post('/api/auth', {
    headers: { origin: 'http://127.0.0.1:3244', 'x-homefit': '1' },
    data: { type: 'demo', actor: '10000000-0000-4000-8000-000000000001' },
  })
  expect(result.status()).toBe(403)
})

test('Public studio uses checked furniture and an uploaded photo without creating an account', async ({
  page,
}) => {
  let sent: string[] = []
  await page.setViewportSize({ width: 320, height: 820 })
  await page.route('**/api/image-studio', async (route) => {
    if (route.request().method() === 'POST') {
      sent = (route.request().postData() ?? '').split('\r\n')
      await route.fulfill({ contentType: 'image/webp', path: 'public/lounge.webp' })
    } else
      await route.fulfill({
        json: {
          ready: true,
          member: false,
          rooms: [],
          remaining: 1,
          sample: {
            id: 'sample',
            label: 'Living room',
            style: 'Contemporary',
            products: [{ name: sofa.name, qty: 1 }],
          },
          products: [sofa, table],
        },
      })
  })
  await page.goto('/image-generation#products')
  await page.getByRole('searchbox', { name: 'Find a product' }).fill('oak')
  await page.getByRole('checkbox', { name: /Mehr coffee table/ }).check()
  await expect(page.getByText(/1 products included · your selection/)).toBeVisible()
  await page.getByLabel('Add a photo (optional)').setInputFiles('public/lounge.webp')
  await expect(page.getByText(/Selecting Edit photo sends this image to Cloudflare/)).toBeVisible()
  await page.getByRole('button', { name: 'Edit photo', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Edited room' })).toBeVisible()
  expect(sent).toContain(table.id)
  expect(sent).not.toContain(sofa.id)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
})

test('Public studio analyses a visitor photo locally without sending it to Gemini', async ({ page }) => {
  let posts = 0
  page.on('request', (req) => {
    if (req.method() === 'POST') posts++
  })
  await page.goto('/photo-studio')
  await page.getByLabel('Choose a photo (optional)').setInputFiles('public/lounge.webp')
  await expect(page.getByRole('img', { name: 'Your selected photo' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Measured palette' }).getByRole('listitem')).toHaveCount(5)
  expect(posts).toBe(0)
})

test('Public studio exposes a simple Project Workspace and a free renovation estimate', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('link', { name: 'Project Workspace', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Plan a room from first idea to finished job.' })
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start a room plan' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open my workspace' })).toBeVisible()
  await page.getByRole('link', { name: 'Estimate a job without signing in' }).click()
  await expect(page).toHaveURL(/renovation$/)
  await page
    .getByRole('combobox', { name: 'Trade', exact: true })
    .selectOption({ label: 'Painter · PKR 2,300 / day' })
  await page.getByLabel('Fewest days').fill('2')
  await page.getByLabel('Most days').fill('3')
  await page.getByRole('button', { name: 'Calculate estimate' }).click()
  await expect(page.getByRole('heading', { name: 'Estimated budget' })).toBeVisible()
  await expect(page.getByText('PKR 4,600 to PKR 6,900', { exact: true }).first()).toBeVisible()
  await expect(page.getByText(/2–3 workdays if run in sequence/)).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
})
