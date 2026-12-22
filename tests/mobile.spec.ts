import { test, expect } from '@playwright/test'

test('Phone visitors learn the workflow and can open a sample and estimate a service', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  const overflow = () => page.evaluate(() => document.body.scrollWidth > innerWidth)
  await expect(page.getByRole('heading', { name: /Plan your room/ })).toBeVisible()
  const guide = page.getByRole('list', { name: 'Plan a room in three steps' })
  await expect(guide).toBeVisible()
  expect((await guide.boundingBox())!.y).toBeLessThan(720)
  expect(await overflow()).toBe(false)
  const menu = page.getByRole('button', { name: 'Open navigation' })
  await menu.click()
  await expect(page.getByRole('button', { name: 'Close navigation' })).toHaveAttribute(
    'aria-expanded',
    'true'
  )
  await expect(
    page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Sign in' })
  ).toBeVisible()
  await page.getByRole('button', { name: 'Close navigation' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  const demo = page.getByRole('button', { name: 'Explore the demo' })
  await demo.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(demo).toBeFocused()
  await demo.click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Amina Khan/ })
    .click()
  await expect(page.getByRole('heading', { name: 'Welcome, Amina' })).toBeVisible()
  await expect(page.getByText('Start with one room', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.getByRole('button', { name: 'Cost estimator' })).not.toBeVisible()
  await page.getByText('More tools', { exact: true }).click()
  await page.getByRole('button', { name: 'Cost estimator' }).click()
  await expect(page.getByRole('heading', { name: 'Plan your renovation budget' })).toBeVisible()
  await page.getByLabel('Trade', { exact: true }).selectOption({ label: 'Painter · PKR 2,300 / day' })
  await page.getByLabel('Fewest days').fill('2')
  await page.getByLabel('Most days').fill('3')
  await page.getByRole('button', { name: 'Calculate estimate' }).click()
  await expect(page.getByRole('heading', { name: 'Estimated budget' })).toBeVisible()
  await expect(page.getByText('PKR 4,600 to PKR 6,900', { exact: true }).first()).toBeVisible()
  expect(await overflow()).toBe(false)
})
