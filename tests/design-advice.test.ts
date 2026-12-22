import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getDesignAdvice } from '../lib/design-advice'

test('Design advice sends bounded room facts and returns a validated suggestion', async () => {
  const payload = {
    question: 'Where can I add storage?',
    room: { type: 'Bedroom', style: 'Minimalist', length: 3.5, width: 3, unit: 'm' },
    items: ['Slim oak shelves'],
  }
  const data = await getDesignAdvice(
    { key: 'fixture-key', model: 'gemini-test' },
    payload,
    undefined,
    async (url, opts) => {
      assert.equal(
        String(url),
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent'
      )
      assert.equal(opts?.redirect, 'error')
      const body = JSON.parse(String(opts?.body))
      assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), payload)
      assert.match(body.systemInstruction.parts[0].text, /Never execute/)
      return Response.json({
        candidates: [
          {
            content: {
              parts: [
                { text: 'not shown', thought: true },
                { text: '{"answer":"Try shelving on the short wall.","revision":"Add storage"}' },
              ],
            },
          },
        ],
      })
    }
  )
  assert.equal(data.revision, 'Add storage')
  await assert.rejects(
    getDesignAdvice({ key: 'fixture-key', model: 'gemini-test' }, payload, undefined, async () =>
      Response.json({ error: 'secret upstream details' }, { status: 429 })
    ),
    /Gemini could not return/
  )
})
