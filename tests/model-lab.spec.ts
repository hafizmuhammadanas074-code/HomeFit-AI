import { expect, test } from '@playwright/test'
test('Model Lab changes real sample rankings via keyboard and explains synthetic evidence', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/model-lab')
  const ranked = page.getByRole('list', { name: 'Ranked products' })
  await expect(ranked.getByRole('listitem')).toHaveCount(3)
  await expect(ranked).toContainText('Slim oak shelves')
  await page.getByRole('radio', { name: 'Compact bedroom' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Family living room' })).toBeChecked()
  await expect(ranked.getByRole('listitem').first()).toContainText('Mehr coffee table')
  await expect(ranked).not.toContainText('Slim oak shelves')
  await page.getByText('What the model learned', { exact: true }).click()
  await expect(page.getByText(/does not measure real customer satisfaction/)).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
})

test('Home shows the three studio entry points and opens the demo Design Studio directly', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: /Open Photo Studio/ }).last()).toHaveAttribute(
    'href',
    '/photo-studio'
  )
  await expect(page.getByRole('link', { name: /Open Model Lab/ }).last()).toHaveAttribute(
    'href',
    '/model-lab'
  )
  await page.getByRole('button', { name: /Try Design Studio/ }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Amina Khan/ })
    .click()
  await expect(page).toHaveURL(/#studio$/)
  await expect(page.getByRole('heading', { name: 'Design studio', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'What powers this studio' })).toHaveCount(0)
})
