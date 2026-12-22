import { expect, test } from '@playwright/test'

test('Showcase profiles share a demo workspace and open safe sample AI tools', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 810 })
  await page.goto('/showcase')
  await expect(page.getByRole('heading', { name: 'Show the whole HomeFit project.' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Amina Khan/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Hira Shah/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Bilal Ahmed/ })).toBeVisible()
  await expect(
    page.getByText(/Editing a photo you uploaded requires a regular customer sign-in/)
  ).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: /Amina Khan/ }).click()
  await expect(page).toHaveURL(/desk\/customer#studio$/)
  const workspace = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'hf_workspace'
  )?.value
  expect(workspace).toBeTruthy()
  await page.goto('/showcase')
  await page.getByRole('button', { name: /Bilal Ahmed/ }).click()
  await expect(page).toHaveURL(/desk\/worker#jobs$/)
  expect((await page.context().cookies()).find((cookie) => cookie.name === 'hf_workspace')?.value).toBe(
    workspace
  )
  await page.goto('/showcase')
  await page.getByRole('button', { name: /Hira Shah/ }).click()
  await expect(page).toHaveURL(/desk\/admin#jobs$/)
  expect((await page.context().cookies()).find((cookie) => cookie.name === 'hf_workspace')?.value).toBe(
    workspace
  )
})
