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
  await expect(page.getByRole('img', { name: 'Generated room concept' })).toBeVisible()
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
  await expect(page.getByRole('img', { name: 'Edited room' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Original room photo' })).toBeVisible()
  await page.getByText('Compare original and edited image', { exact: true }).click()
  const slider = page.getByRole('slider', { name: 'Edited image coverage' })
  await slider.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', '100% edited image')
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
  await expect(page.getByRole('img', { name: 'Edited room' })).toBeVisible()
  expect(body).toContain('name="photo"; filename="lounge.webp"')
  expect(body).toContain('name="consent"')
  expect(body).not.toContain('name="samplePhoto"')
})

test('recommendations follow the current goal, furniture selection and edit mode', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  const make = (id: string, name: string, category: string, rooms = ['Living room']) => ({
    id,
    name,
    category,
    rooms,
    styles: ['Contemporary'],
    material: 'Wood',
    price: 1,
  })
  const sofa = make('sofa', 'Linen sofa', 'Sofa')
  const cabinet = make('cabinet', 'Oak cabinet', 'Storage')
  const wrongRoom = make('bath', 'Bath cabinet', 'Storage', ['Bathroom'])
  const console = make('console', 'Reed console', 'TV unit')
  await page.route('**/api/image-studio', (route) =>
    route.fulfill({
      json: { ...fixture(false), products: [sofa, wrongRoom, cabinet, console] },
    })
  )
  await page.goto('/image-generation')
  const recommendations = page.getByRole('region', { name: 'Recommended for your task' })
  await expect(recommendations.getByRole('button', { name: 'Add Linen sofa' })).toBeVisible()
  await recommendations.getByLabel('What are you working on?').selectOption('storage')
  await expect(recommendations.getByRole('button', { name: 'Add Oak cabinet' })).toBeVisible()
  await recommendations.getByRole('button', { name: 'Add Oak cabinet' }).click()
  await expect(page.getByRole('checkbox', { name: /Oak cabinet/ })).toBeChecked()
  await expect(recommendations.getByRole('button', { name: 'Add Reed console' })).toBeVisible()
  await page.getByRole('button', { name: 'Use sample photo' }).click()
  await expect(recommendations).toContainText('Keep the room layout')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
})

test('shows the daily image allowance before a visitor submits', async ({ page }) => {
  await page.route('**/api/image-studio', (route) =>
    route.fulfill({ json: { ...fixture(false), remaining: 10, dailyLimit: 10 } })
  )
  await page.goto('/image-generation')
  await expect(page.getByRole('status')).toContainText('10 free image tries left today.')
  await expect(page.getByRole('button', { name: 'Generate room image' })).toBeEnabled()
})
