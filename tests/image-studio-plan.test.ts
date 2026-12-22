import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ownedImageRooms, productImagePrompt, sampleImageRoom } from '../lib/image-studio-plan'
import { seed } from '../lib/seed'
test('Image generation includes every product from the selected plan and exposes only owned rooms', () => {
  const state = seed()
  const owned = ownedImageRooms(state, state.rooms[0].owner)
  assert.equal(owned.length, 1)
  assert.equal(owned[0].id, state.rooms[0].id)
  assert.notEqual(sampleImageRoom.products.length, 0)
  for (const room of [owned[0], sampleImageRoom]) {
    const prompt = productImagePrompt(room, false)
    for (const item of room.products) assert.ok(prompt.includes(item.name), item.name)
    assert.match(prompt, /represent every listed product/)
    assert.match(productImagePrompt(room, true), /Redesign the pictured room/)
  }
})

test('Studio selection uses only available catalogue items and rejects duplicate or unknown IDs', async () => {
  const { studioProducts, withStudioProducts } = await import('../lib/image-studio-plan')
  const s = seed()
  const catalogue = studioProducts(s.products)
  const [first, second] = catalogue
  const result = withStudioProducts(sampleImageRoom, catalogue, [second.id, first.id])
  assert.deepEqual(
    result?.products.map((p) => p.name),
    [second.name, first.name]
  )
  assert.equal(withStudioProducts(sampleImageRoom, catalogue, [first.id, first.id]), null)
  assert.equal(withStudioProducts(sampleImageRoom, catalogue, ['not-in-the-catalogue']), null)
})
