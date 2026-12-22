import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyse, visionProvider } from '../lib/ai'
import { seed } from '../lib/seed'

test('Gemini room analysis uses an opt-in configured model and sends only room kind plus the chosen photo', async () => {
  const env = { ...process.env }
  const fetchBefore = globalThis.fetch
  const room = seed().rooms[0]
  try {
    process.env.VISION_PROVIDER = 'gemini'
    process.env.VISION_API_KEY = 'fake-key-for-mock'
    process.env.VISION_MODEL = 'test-vision-model'
    assert.equal(visionProvider(), 'gemini')
    globalThis.fetch = async (url, options) => {
      assert.equal(
        String(url),
        'https://generativelanguage.googleapis.com/v1beta/models/test-vision-model:generateContent'
      )
      const body = JSON.parse(String(options?.body))
      assert.equal(new Headers(options?.headers).get('x-goog-api-key'), 'fake-key-for-mock')
      assert.match(body.systemInstruction.parts[0].text, /No inferred measurements/)
      assert.deepEqual(body.contents[0].parts, [
        { text: JSON.stringify({ type: room.type }) },
        { inlineData: { mimeType: 'image/webp', data: Buffer.from('test photo').toString('base64') } },
      ])
      return Response.json({
        candidates: [{ content: { parts: [{ text: '{"observations":"A window on the left."}' }] } }],
      })
    }
    assert.equal(await analyse(Buffer.from('test photo'), room), 'A window on the left.')
    globalThis.fetch = async () => Response.json({ candidates: [] })
    await assert.rejects(analyse(Buffer.from('test photo'), room), /did not return valid/)
    process.env.VISION_MODEL = '../other-provider'
    assert.equal(visionProvider(), null)
  } finally {
    for (const key of ['VISION_PROVIDER', 'VISION_API_KEY', 'VISION_MODEL']) {
      if (env[key] === undefined) delete process.env[key]
      else process.env[key] = env[key]
    }
    globalThis.fetch = fetchBefore
  }
})
