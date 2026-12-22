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
  const input = page.getByLabel('What would you like to change?')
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
  await page.goto('/design-chat')
  await expect(page.getByText(/type here or use your keyboard’s dictation/i)).toBeVisible()
  const input = page.getByLabel('What would you like to change?')
  await input.fill('Brighten a study.')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(
    page.getByRole('region', { name: 'Room design conversation' }).getByRole('alert')
  ).toHaveText('Day limit reached.')
  await expect(input).toHaveValue('Brighten a study.')
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled()
})
