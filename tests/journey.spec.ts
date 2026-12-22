import { test, expect } from '@playwright/test'
test('Three roles, saved project, revisions, shopping, quotes, progress and demo payment', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  const go = async (name: string) => {
    const nav = p.getByRole('navigation', { name: 'Workspace navigation' })
    const target = nav.getByRole('button', { name, exact: true })
    if (!(await target.isVisible())) await nav.getByText('More tools', { exact: true }).click()
    await target.click()
  }
  const snap = async (name: string) => {
    if (process.env.CAPTURE) await p.screenshot({ path: '../' + name + '.png', fullPage: true })
  }
  const mobile = async (name: string) => {
    await p.setViewportSize({ width: 390, height: 844 })
    await p.waitForTimeout(260)
    expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
    await snap(name)
    await p.setViewportSize({ width: 1440, height: 980 })
  }
  const login = async (name: string) => {
    await p.goto('/')
    await button('Try demo').click()
    await p.locator('dialog button').filter({ hasText: name }).click()
    await expect(p.getByText('Welcome, ' + name.split(' ')[0], { exact: true })).toBeVisible()
  }
  const field = (name: string) => p.locator('[name="' + name + '"]').first()
  const submit = async (name: string) => {
    const resp = p.waitForResponse(
      (r) => r.url().endsWith('/api/workspace') && r.request().method() === 'POST'
    )
    await button(name).first().click()
    const r = await resp
    expect(r.ok(), r.ok() ? '' : await r.text()).toBeTruthy()
    await p.waitForTimeout(150)
  }
  await p.goto('/')
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(500)
  await snap('landing')
  await mobile('phone')
  await button('Next design').click()
  await expect(p.getByText('Earth & linen').first()).toBeVisible()
  await login('Amina Khan')
  await snap('dashboard')
  await mobile('dash-phone')
  await p.goto('/desk/admin')
  await expect(p).toHaveURL(/desk\/customer/)
  await button('New project').click()
  await p.getByText('More project details', { exact: true }).click()
  await p.getByText('More room options', { exact: true }).click()
  for (const [name, value] of Object.entries({
    name: 'Examiner home',
    total: '160000',
    length: '4',
    width: '3.8',
    budget: '116000',
    brief: 'Storage and a warm modern look',
  }))
    await field(name).fill(value)
  await field('type').selectOption('Bedroom')
  await submit('Save room & open studio')
  await expect(button('Generate three designs')).toBeVisible()
  await p.reload()
  await expect(p.getByText('Storage and a warm modern look', { exact: true })).toBeVisible()
  await submit('Generate three designs')
  await expect(p.locator('.planGrid button')).toHaveCount(3)
  await snap('studio')
  await mobile('studio-phone')
  await p.getByLabel('Design change').fill('Make it brighter and reduce cost by 15%')
  await submit('Revise')
  await expect(p.getByText(/Lighter palette/).first()).toBeVisible()
  await expect(p.locator('.versions option')).toHaveCount(4)
  await submit('Add plan to list')
  await expect(p.locator('.cart').first()).toBeVisible()
  await p.reload()
  await expect(p.locator('.cart').first()).toBeVisible()
  await go('Catalogue')
  await expect(p.locator('.products article')).toHaveCount(37)
  await snap('shop')
  await p.getByLabel('Search products').fill('bed')
  await p
    .getByRole('button', { name: /Favourite/ })
    .first()
    .click()
  await expect(p.getByRole('button', { name: /Favourite/ }).first()).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await p.locator('.products input').nth(0).check()
  await p.locator('.products input').nth(1).check()
  await button('Compare (2/3)').click()
  await expect(p.getByRole('dialog')).toBeVisible()
  await button('Close').click()
  await go('Shopping list')
  await button('Request quote').click()
  await field('notes').fill('Please quote this room')
  await submit('Submit request')
  await expect(p.getByText('Please quote this room')).toBeVisible()
  await login('Hira Shah')
  await go('Workers')
  await submit('Approve')
  await go('Quotes & bookings')
  await field('worker').selectOption({ index: 1 })
  await submit('Assign')
  await login('Sana Malik')
  await expect(p.getByText('Please quote this room')).toHaveCount(0)
  await login('Bilal Ahmed')
  await submit('Accept assignment')
  for (const [name, val] of Object.entries({
    scope: 'Furniture setup',
    materials: '4500',
    labour: '1100',
    days: '2',
  }))
    await field(name).fill(val)
  await submit('Submit quotation')
  await login('Amina Khan')
  await go('Quotes & bookings')
  await expect(p.getByText('Furniture setup')).toBeVisible()
  await submit('Accept quote')
  await p.locator('summary').filter({ hasText: 'Demo payment' }).first().click()
  await submit('Submit demo payment')
  await login('Hira Shah')
  await go('Payments')
  await submit('Confirm demo')
  await login('Bilal Ahmed')
  await field('when').fill('2027-02-02')
  await submit('Schedule work')
  await submit('Start work')
  await submit('Mark completed')
  await login('Amina Khan')
  await go('Quotes & bookings')
  await expect(p.locator('.pill').filter({ hasText: 'Completed' })).toBeVisible()
  await expect(p.getByText('Demo payment · Confirmed', { exact: true })).toBeVisible()
  await mobile('jobs-phone')
  expect(errors).toEqual([])
})
