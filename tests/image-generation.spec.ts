import { expect, test } from '@playwright/test'

const sample = {
  id: 'sample',
  label: 'Living room',
  style: 'Contemporary',
  products: [
    { qty: 1, name: 'Noor linen sofa' },
    { qty: 1, name: 'Mehr coffee table' },
  ],
}
const fixture = (member: boolean) => ({ ready: true, member, remaining: 1, rooms: [], sample })

test('Image Generation is one click away; a blank photo generates from the product list', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  let body = ''
  let used = false
  await page.route('**/api/image-studio', async (route) => {
    if (route.request().method() === 'POST') {
      body = route.request().postData() ?? ''
      used = true
      await route.fulfill({ contentType: 'image/webp', path: 'public/lounge.webp' })
    } else {
      await route.fulfill({ json: { ...fixture(false), remaining: Number(!used) } })
    }
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Generate or edit a room image' }).click()
  await expect(page).toHaveURL(/image-generation$/)
  await expect(page.getByLabel('Add a photo (optional)')).toBeVisible()
  await expect(page.getByText(/2 products included/)).toBeVisible()
  await page.getByRole('button', { name: 'Generate room image' }).click()
  await expect(page.getByRole('img', { name: 'AI-generated room concept' })).toBeVisible()
  expect(body).toContain('name="room"')
  expect(body).not.toContain('name="photo"')
  expect(body).not.toContain('name="samplePhoto"')
  await expect(page.getByRole('button', { name: 'Generate room image' })).toBeDisabled()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
})

test('Use sample photo switches the same button to edit and keeps the original visible', async ({
  page,
}) => {
  let body = ''
  await page.route('**/api/image-studio', async (route) => {
    if (route.request().method() === 'POST') {
      body = route.request().postData() ?? ''
      await route.fulfill({ contentType: 'image/webp', path: 'public/lounge.webp' })
    } else await route.fulfill({ json: fixture(false) })
  })
  await page.goto('/image-generation')
  await page.getByRole('button', { name: 'Use sample photo' }).click()
  await page.getByRole('button', { name: 'Edit photo', exact: true }).click()
  await expect(page.getByRole('img', { name: 'AI-edited room' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Original room photo' })).toBeVisible()
  await page.getByText('Drag to compare original and AI edit', { exact: true }).click()
  const slider = page.getByRole('slider', { name: 'AI edit coverage' })
  await slider.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', '100% AI edit')
  expect(body).toContain('name="samplePhoto"')
  expect(body).not.toContain('name="photo"')
})

test('A signed-in customer adds one photo and edits without filling out a room form', async ({
  page,
}) => {
  let body = ''
  await page.route('**/api/image-studio', async (route) => {
    if (route.request().method() === 'POST') {
      body = route.request().postData() ?? ''
      await route.fulfill({ contentType: 'image/webp', path: 'public/lounge.webp' })
    } else await route.fulfill({ json: fixture(true) })
  })
  await page.goto('/image-generation')
  await page.getByLabel('Add a photo (optional)').setInputFiles('public/lounge.webp')
  await page.getByRole('button', { name: 'Edit photo', exact: true }).click()
  await expect(page.getByRole('img', { name: 'AI-edited room' })).toBeVisible()
  expect(body).toContain('name="photo"; filename="lounge.webp"')
  expect(body).toContain('name="consent"')
  expect(body).not.toContain('name="samplePhoto"')
})
