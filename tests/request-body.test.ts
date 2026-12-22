import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boundedJson } from '../lib/request-body'

test('JSON request limits apply to the body and reject malformed or non-object JSON', async () => {
  const request = (body: string) =>
    new Request('https://homefit.invalid', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    })
  assert.deepEqual(await boundedJson(request('{"type":"demo"}')), { type: 'demo' })
  await assert.rejects(boundedJson(request('{"data":"oversized"}'), 8), { status: 413 })
  await assert.rejects(boundedJson(request('[')), { status: 400 })
  await assert.rejects(boundedJson(request('null')), { status: 400 })
})
