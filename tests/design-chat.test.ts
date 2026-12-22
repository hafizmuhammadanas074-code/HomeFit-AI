import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chatRequest, getChatReply } from '../lib/design-chat'
import { imageLimitMessage } from '../lib/image-limit-message'

test('chat validates roles, consent and message sizes', () => {
  const user = { role: 'user', text: 'Make a bedroom brighter.' }
  assert.equal(chatRequest.safeParse({ consent: true, messages: [user] }).success, true)
  assert.equal(chatRequest.safeParse({ consent: false, messages: [user] }).success, false)
  assert.equal(
    chatRequest.safeParse({ consent: true, messages: [{ ...user, role: 'system' }] }).success,
    false
  )
  assert.equal(chatRequest.safeParse({ consent: true, messages: [user, user, user] }).success, false)
  assert.equal(
    chatRequest.safeParse({ consent: true, messages: [{ ...user, text: 'x'.repeat(701) }] }).success,
    false
  )
  assert.equal(chatRequest.safeParse({ consent: true, area: 'images', messages: [user] }).success, true)
  assert.equal(
    chatRequest.safeParse({ consent: true, area: '/image-generation?id=private', messages: [user] })
      .success,
    false
  )
  assert.match(imageLimitMessage('guest_pool'), /shared visitor images/)
  assert.match(imageLimitMessage('personal'), /This browser/)
})

test('Gemini chat forwards bounded conversation, keeps the key out of the URL and ignores thought parts', async () => {
  const messages = chatRequest.parse({
    consent: true,
    messages: [
      { role: 'user', text: 'Help with a narrow room.' },
      { role: 'model', text: 'What is your priority?' },
      { role: 'user', text: 'Storage.' },
    ],
  }).messages
  const reply = await getChatReply(
    { key: 'test-key', model: 'gemini-test' },
    messages,
    undefined,
    async (url, options) => {
      assert.equal(
        url,
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent'
      )
      assert.equal(new Headers(options?.headers).get('x-goog-api-key'), 'test-key')
      const body = JSON.parse(String(options?.body))
      assert.deepEqual(
        body.contents.map((m: { role: string }) => m.role),
        ['user', 'model', 'user']
      )
      assert.equal(body.contents[2].parts[0].text, 'Storage.')
      return Response.json({
        candidates: [
          {
            content: {
              parts: [{ text: 'private thought', thought: true }, { text: 'Use a shallow cabinet.' }],
            },
          },
        ],
      })
    }
  )
  assert.equal(reply, 'Use a shallow cabinet.')
  await assert.rejects(
    getChatReply(
      { key: 'test-key', model: 'gemini-test' },
      messages,
      undefined,
      async () => new Response('private provider body', { status: 429 })
    ),
    /Gemini is at capacity/
  )
})
