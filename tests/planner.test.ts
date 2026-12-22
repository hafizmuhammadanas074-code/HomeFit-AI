import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, view } from '../lib/actions'
import { extract, design, rank, predict } from '../lib/planner'
import { seed } from '../lib/seed'
import { getPlan, roomInput, allowance, now, id, Problem } from '../lib/types'
import { propose } from '../lib/ai'
import { cleanImage } from '../lib/photos'
import { readFileSync } from 'node:fs'

test('Independent profiles produce different bills, layouts and personalisation', () => {
  const s = seed(),
    [a, b] = s.rooms.map((r) => getPlan(s, r)!)
  assert.notDeepEqual(a.palette, b.palette)
  assert.notDeepEqual(a.items, b.items)
  assert.ok(b.cost.total > a.cost.total)
  assert.match(a.layout, /headboard/)
  assert.match(b.layout, /seating/)
  assert.equal(a.brief.area, 10.8)
  assert.equal(s.products.length, 37)
  for (const p of s.proposals) {
    const c = p.cost
    assert.equal(
      c.products + c.materials,
      p.items.reduce((n, x) => n + x.qty * x.price, 0)
    )
    assert.equal(
      c.labour,
      p.tasks.reduce((n, x) => n + x.labour, 0)
    )
    assert.equal(c.total, c.products + c.materials + c.labour + c.service + c.delivery + c.contingency)
    assert.ok(
      p.items.every((i) => s.products.some((prod) => prod.id === i.product && prod.price === i.price))
    )
  }
  assert.ok(s.proposals.some((p) => p.cost.total > p.brief.target))
})
test('A 15% cut, subsequent style request and exclusions retain context and originals', async () => {
  const s = seed(),
    me = s.profiles[0],
    r = s.rooms[0],
    before = getPlan(s, r)!,
    snapshot = JSON.stringify(before)
  await act(
    s,
    me,
    {
      type: 'revise',
      room: r.id,
      plan: before.id,
      change: 'Make it brighter and reduce the cost by 15%',
    },
    true
  )
  const next = getPlan(s, r)!
  assert.equal(next.parent, before.id)
  assert.equal(next.brief.target, Math.floor(before.cost.total * 0.85))
  assert.equal(next.brief.bright, true)
  assert.ok(next.cost.total <= before.cost.total * 0.85)
  assert.equal(JSON.stringify(before), snapshot)
  assert.deepEqual(next.brief.dimensions, before.brief.dimensions)
  await act(
    s,
    me,
    {
      type: 'revise',
      room: r.id,
      plan: next.id,
      change: 'Use wooden finishes and a Scandinavian style',
    },
    true
  )
  const third = getPlan(s, r)!
  assert.equal(third.brief.style, 'Scandinavian')
  assert.equal(third.brief.bright, true)
  assert.ok(third.cost.total <= next.brief.target)
  assert.ok(third.brief.needs.includes('Extra storage'))
  const premium = s.proposals.find((x) => x.room === s.rooms[1].id && x.tier === 'Premium')!
  assert.ok(premium.items.some((i) => i.category === 'TV unit'))
  const revised = design(s, s.profiles[1], s.rooms[1], premium, 'Remove the TV unit')[0]
  assert.equal(
    revised.items.some((i) => i.category === 'TV unit'),
    false
  )
})
test('No invented measurements. Rotation, allocations, ceilings and synthetic estimator', () => {
  const s = seed(),
    r = s.rooms[0],
    p = s.projects[0]
  assert.equal(roomInput.safeParse({ ...r, width: 0 }).success, false)
  assert.equal(roomInput.safeParse({ ...r, length: null }).success, false)
  r.width = 3
  r.length = 3
  r.unit = 'ft'
  const b = extract(s, s.profiles[0], r)
  assert.equal(b.area, 0.84)
  const out = rank(s, r, b)
  assert.match(out.find((m) => m.id === s.products[4].id)!.reason, /Too large/)
  assert.ok(out.some((m) => m.eligible))
  assert.equal(
    rank(s, r, { ...b, target: 200 }, false).some((m) => m.eligible),
    false
  )
  s.rooms.push({ ...r, id: id(), selected: undefined, budget: 120000 })
  assert.equal(allowance(s, p, r), 5000)
  assert.ok(Math.abs(predict([0.7, 1, 1, 0, 1, 1, 0, 1, 0]) - 0.8827211345190702) < 1e-10)
})
test('Only assigned workers see a shared photo, job state and money. Admin cannot read chat', async () => {
  const s = seed(),
    [a, z, b, w, h, o] = s.profiles,
    j = s.jobs[0],
    photo = id()
  s.media.push({ id: photo, owner: a.id, kind: 'Room', room: j.room, path: 'demo', at: now() })
  assert.equal(view(s, b, true).db.media.length, 0)
  j.share = photo
  assert.equal(view(s, b, true).db.media.length, 1)
  for (const p of [z, w, h, o]) assert.equal(view(s, p, true).db.media.length, 0)
  assert.equal(view(s, h, true).db.messages.length, 0)
  await assert.rejects(act(s, a, { type: 'assign', job: j.id, worker: b.id }, true), Problem)
  await assert.rejects(
    act(s, z, { type: 'select', room: j.room, plan: s.rooms[0].selected }, true),
    Problem
  )
  await assert.rejects(act(s, h, { type: 'assign', job: j.id, worker: o.id }, true), Problem)
  await assert.rejects(act(s, w, { type: 'update', job: j.id, body: 'test' }, true), Problem)
  await assert.rejects(act(s, b, { type: 'status', job: j.id, status: 'Completed' }, true), Problem)
  await act(s, h, { type: 'assign', job: j.id, worker: w.id }, true)
  assert.equal(view(s, b, true).db.jobs.length, 0)
  assert.equal(view(s, w, true).db.media.length, 1)
  await act(s, a, { type: 'profile', data: { ...a, role: 'admin' } }, true)
  assert.equal(a.role, 'customer')
})
test('Server rejects spoofed images and accepts the real sample WebP', async () => {
  const valid = readFileSync('public/collection.webp')
  await assert.rejects(cleanImage(new File([valid], 'photo.jpg', { type: 'image/jpeg' })), Problem)
  await assert.rejects(cleanImage(new File(['hello'], 'photo.png', { type: 'image/png' })), Problem)
  await assert.rejects(
    cleanImage(new File([Buffer.alloc(3000001)], 'photo.webp', { type: 'image/webp' })),
    Problem
  )
  assert.ok(
    (await cleanImage(new File([valid], 'photo.webp', { type: 'image/webp' }))).byteLength > 1000
  )
})
test('Missing key, invalid JSON, invalid product IDs and rate limiting have explicit fallbacks', async () => {
  const s = seed(),
    original = global.fetch,
    key = process.env.GROQ_API_KEY
  try {
    delete process.env.GROQ_API_KEY
    assert.equal((await propose(s, s.profiles[0], s.rooms[0], false))[0].source, 'Rules planner')
    process.env.GROQ_API_KEY = 'local-test-only'
    for (const content of [
      '',
      'bad json',
      JSON.stringify({
        priorities: [],
        concepts: ['Budget-Friendly', 'Balanced', 'Premium'].map((tier) => ({
          tier,
          products: [id()],
          summary: 'summary',
          layout: 'layout',
          tradeoff: 'cost',
          work: 'finish',
        })),
      }),
    ]) {
      global.fetch = async () =>
        content
          ? Response.json({ choices: [{ message: { content } }] })
          : new Response('', { status: 429 })
      const result = await propose(s, s.profiles[0], s.rooms[0], false)
      assert.equal(result.length, 3)
      assert.match(result[0].source, /fallback/)
    }
  } finally {
    global.fetch = original
    if (key) process.env.GROQ_API_KEY = key
    else delete process.env.GROQ_API_KEY
  }
})

test('Generate new options accepts a room with long valid notes and preserves its original text', async () => {
  const s = seed()
  const r = s.rooms[0]
  r.use = 'A family gathering space for quiet reading. '.repeat(31).slice(0, 1300)
  r.needs = Array.from(
    { length: 12 },
    (_, i) =>
      i +
      1 +
      ' ' +
      'Quiet reading and space for weekend family gatherings beside the windows and near storage. '
        .repeat(2)
        .slice(0, 95)
  )
  assert.equal(roomInput.safeParse(r).success, true)
  const before = s.proposals.length
  const key = await act(s, s.profiles[0], { type: 'generate', room: r.id }, true)
  assert.equal(key, r.selected)
  assert.equal(s.proposals.length, before + 3)
  for (const p of s.proposals.slice(before)) {
    assert.ok(p.reasons[0].endsWith('…'))
    assert.ok(p.reasons.every((reason) => reason.length <= 1300))
    assert.ok(p.items.every((item) => item.reason.length <= 1300))
  }
  assert.equal(r.use.length, 1300)
})
