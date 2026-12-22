import { expect, test } from '@playwright/test'

test('a visitor starts a design chat by voice, checks the transcript and hears the reply', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.addInitScript(() => {
    class Recognition {
      onresult?: (input: unknown) => void
      onend?: () => void
      start() {
        setTimeout(() => {
          this.onresult?.({ results: [[{ transcript: 'I need storage in my small bedroom.' }]] })
          this.onend?.()
        }, 60)
      }
      stop() {
        this.onend?.()
      }
      abort() {
        this.onend?.()
      }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: Recognition })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        cancel() {},
        getVoices: () => [],
        speak: (utterance: SpeechSynthesisUtterance) => {
          document.body.dataset.spoken = utterance.text
          utterance.onend?.(new Event('end') as SpeechSynthesisEvent)
        },
      },
    })
  })
  const calls: Array<{ role: string; text: string }[]> = []
  await page.route('**/api/design-chat', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { ready: true, remaining: 4 } })
    calls.push(route.request().postDataJSON().messages)
    return route.fulfill({
      json: {
        text: calls.length === 1 ? 'Try a shallow cabinet.' : 'Leave a clear path beside the bed.',
        remaining: 4 - calls.length,
      },
    })
  })
  await page.goto('/design-chat')
  await page.getByRole('button', { name: 'Use microphone' }).click()
  const input = page.getByLabel('How can I help?')
  await expect(input).toHaveValue('I need storage in my small bedroom.')
  expect(calls).toHaveLength(0)
  await page.getByLabel('Read replies aloud').check()
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('log')).toContainText('Try a shallow cabinet.')
  await expect(page.locator('body')).toHaveAttribute('data-spoken', 'Try a shallow cabinet.')
  await input.fill('What can I put next to the bed?')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('log')).toContainText('Leave a clear path beside the bed.')
  expect(calls[1].map((m) => m.role)).toEqual(['user', 'model', 'user'])
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
  await page.getByRole('button', { name: 'Clear conversation' }).click()
  await expect(page.getByRole('log', { includeHidden: true })).toBeEmpty()
})

test('chat explains an exhausted quota, keeps the draft and provides a typing fallback', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined })
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined })
  })
  let used = false
  await page.route('**/api/design-chat', (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({ json: { ready: true, remaining: used ? 0 : 1 } })
    used = true
    return route.fulfill({ status: 429, json: { error: 'Day limit reached.', remaining: 0 } })
  })
  await page.goto('/photo-studio')
  await page.getByRole('button', { name: 'Open HomeFit help chat' }).click()
  await expect(page.getByText(/type here or use your keyboard’s dictation/i)).toBeVisible()
  const input = page.getByLabel('How can I help?')
  await input.fill('Brighten a study.')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('region', { name: 'Help conversation' }).getByRole('alert')).toHaveText(
    'Day limit reached.'
  )
  await expect(input).toHaveValue('Brighten a study.')
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled()
})

test('one help bubble appears on every common page and keeps the draft when closed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  let statusCalls = 0
  let last: { area?: string; messages?: { text: string }[] } | undefined
  await page.route('**/api/design-chat', async (route) => {
    if (route.request().method() === 'GET') {
      statusCalls++
      return route.fulfill({ json: { ready: true, remaining: 4 } })
    }
    last = route.request().postDataJSON()
    return route.fulfill({ json: { text: 'Eight times seven is 56.', remaining: 3 } })
  })
  for (const path of [
    '/',
    '/photo-studio',
    '/compare-plans',
    '/workspace',
    '/renovation',
    '/image-generation?example=private',
  ]) {
    await page.goto(path)
    await expect(page.getByRole('button', { name: 'Open HomeFit help chat' })).toBeVisible()
    await expect(page.getByRole('navigation').getByText('Design Chat', { exact: true })).toHaveCount(0)
  }
  expect(statusCalls).toBe(0)
  const bubble = page.getByRole('button', { name: 'Open HomeFit help chat' })
  await bubble.click()
  const help = page.getByRole('dialog', { name: 'HomeFit Help' })
  await expect(help).toBeVisible()
  await expect(help.getByRole('button', { name: 'How do I generate a room image?' })).toBeVisible()
  const input = help.getByLabel('How can I help?')
  await input.fill('What is eight times seven?')
  await page.keyboard.press('Escape')
  await expect(help).toBeHidden()
  await expect(bubble).toBeFocused()
  await bubble.click()
  await expect(input).toHaveValue('What is eight times seven?')
  await help.getByRole('button', { name: 'Send' }).click()
  await expect(help.getByRole('log')).toContainText('56')
  expect(last).toMatchObject({ area: 'images', messages: [{ text: 'What is eight times seven?' }] })
  expect(JSON.stringify(last)).not.toContain('private')
  await help.getByRole('button', { name: 'Close help chat' }).click()
  await expect(page).toHaveURL(/image-generation\?example=private$/)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
})
