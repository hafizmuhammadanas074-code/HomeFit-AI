import assert from 'node:assert/strict'
import { test } from 'node:test'
import sharp from 'sharp'
import { generateSampleImage, sampleGenerationSettings } from '../lib/sample-generation'

test('Free sample image generation is off unless explicitly configured', () => {
  const env = { CLOUDFLARE_ACCOUNT_ID: 'b'.repeat(32), CLOUDFLARE_WORKERS_AI_TOKEN: 'fixture' }
  assert.equal(sampleGenerationSettings(env), null)
  assert.equal(sampleGenerationSettings({ ...env, HOMEFIT_FREE_IMAGE_TRIAL: '0' }), null)
  assert.ok(sampleGenerationSettings({ ...env, HOMEFIT_FREE_IMAGE_TRIAL: '1' }))
})

test('Free sample generation sends fixed nonpersonal input, returns WebP, and hides provider errors', async () => {
  const original = globalThis.fetch
  const bytes = await sharp({ create: { width: 20, height: 20, channels: 3, background: 'red' } })
    .jpeg()
    .toBuffer()
  const settings = { account: 'a'.repeat(32), key: 'fixture' }
  try {
    globalThis.fetch = async (url, init) => {
      assert.equal(
        String(url),
        `https://api.cloudflare.com/client/v4/accounts/${settings.account}/ai/run/@cf/black-forest-labs/flux-1-schnell`
      )
      assert.equal(init?.redirect, 'error')
      const payload = JSON.parse(String(init?.body))
      assert.deepEqual(Object.keys(payload).sort(), ['prompt', 'steps'])
      assert.match(payload.prompt, /living room/)
      return Response.json({ success: true, result: { image: bytes.toString('base64') } })
    }
    const output = await generateSampleImage(settings, new AbortController().signal)
    assert.equal((await sharp(output).metadata()).format, 'webp')
    globalThis.fetch = async () => Response.json({ secret: 'not displayed' }, { status: 429 })
    await assert.rejects(
      generateSampleImage(settings, new AbortController().signal),
      /^Error: Image generation is temporarily unavailable\.$/
    )
  } finally {
    globalThis.fetch = original
  }
})

test('The existing production secret name also activates the free provider without exposing its value', () => {
  const env = { CLOUDFLARE_ACCOUNT_ID: 'b'.repeat(32), CLOUDFLARE_WORKER_AI_API: 'legacy-fixture' }
  assert.equal(sampleGenerationSettings(env), null)
  assert.deepEqual(sampleGenerationSettings({ ...env, HOMEFIT_FREE_IMAGE_TRIAL: '1' }), {
    account: env.CLOUDFLARE_ACCOUNT_ID,
    key: 'legacy-fixture',
  })
})
