import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { PGlite } from '@electric-sql/pglite'
import { fixed } from '../lib/catalog'
import {
  authorizedRoomPhoto,
  editRoomPhoto,
  roomPreviewRequest,
  roomPreviewSettings,
} from '../lib/room-preview'
import { seed } from '../lib/seed'
import { id, Problem } from '../lib/types'

test('Image previews default off, require explicit consent and only accept the customer’s original room photo', () => {
  assert.equal(roomPreviewSettings({ OPENAI_IMAGE_API_KEY: 'local-test-secret' }), null)
  assert.equal(roomPreviewSettings({ HOMEFIT_IMAGE_PREVIEWS: '1' }), null)
  assert.equal(
    roomPreviewSettings({
      HOMEFIT_IMAGE_PREVIEWS: '1',
      OPENAI_IMAGE_API_KEY: 'local-test-secret',
      OPENAI_IMAGE_MODEL: 'dall-e-2',
    }),
    null
  )
  assert.deepEqual(
    roomPreviewSettings({
      HOMEFIT_IMAGE_PREVIEWS: '1',
      OPENAI_IMAGE_API_KEY: 'local-test-secret',
    }),
    { key: 'local-test-secret', model: 'gpt-image-2.6-flare' }
  )
  const state = seed(),
    me = state.profiles[0],
    someoneElse = state.profiles[1],
    room = state.rooms.find((r) => r.owner === me.id)!,
    otherRoom = state.rooms.find((r) => r.owner === someoneElse.id)!,
    photo = id()
  const media = {
    id: photo,
    kind: 'Room' as 'Room' | 'Progress',
    room: room.id,
    owner: me.id,
    path: me.id + '/' + photo + '.webp',
    at: '',
  }
  state.media.push(media)
  const candidate = { actor: me.id, room: room.id, photo, consent: true }
  assert.equal(roomPreviewRequest.safeParse({ ...candidate, consent: false }).success, false)
  assert.equal(roomPreviewRequest.safeParse({ ...candidate, direction: 'x'.repeat(401) }).success, false)
  assert.equal(roomPreviewRequest.safeParse({ ...candidate, path: 'not accepted' }).success, false)
  const input = roomPreviewRequest.parse(candidate)
  assert.equal(authorizedRoomPhoto(state, me, false, input).id, photo)
  const denied = (f: () => unknown, status: number) =>
    assert.throws(f, (e) => e instanceof Problem && e.status === status)
  denied(() => authorizedRoomPhoto(state, me, true, input), 403)
  denied(() => authorizedRoomPhoto(state, { ...me, active: false }, false, input), 403)
  denied(() => authorizedRoomPhoto(state, { ...me, role: 'worker' }, false, input), 403)
  denied(() => authorizedRoomPhoto(state, someoneElse, false, input), 403)
  denied(
    () =>
      authorizedRoomPhoto(state, someoneElse, false, {
        ...input,
        actor: someoneElse.id,
        room: otherRoom.id,
      }),
    404
  )
  denied(() => authorizedRoomPhoto(state, someoneElse, false, { ...input, actor: someoneElse.id }), 404)
  media.kind = 'Progress'
  denied(() => authorizedRoomPhoto(state, me, false, input), 404)
  media.kind = 'Room'
  media.path = someoneElse.id + '/' + photo + '.webp'
  denied(() => authorizedRoomPhoto(state, me, false, input), 404)
})

test('Room-image adapter uses one bounded, private provider request and returns normalized WebP', async () => {
  const source = readFileSync('public/collection.webp')
  const config = { key: 'local-test-secret', model: 'gpt-image-2' as const }
  let calls = 0
  const mock: typeof fetch = async (url, request) => {
    calls++
    assert.equal(url, 'https://api.openai.com/v1/images/edits')
    assert.equal(request?.method, 'POST')
    assert.equal(request?.redirect, 'error')
    assert.equal(new Headers(request?.headers).get('authorization'), 'Bearer local-test-secret')
    const form = request?.body
    assert.ok(form instanceof FormData)
    assert.equal(form.get('n'), '1')
    assert.equal(form.get('model'), config.model)
    assert.match(String(form.get('prompt')), /Pale oak/)
    const photo = form.get('image')
    assert.ok(photo instanceof File)
    assert.equal(photo.name, 'room.webp')
    const pixels = await sharp(Buffer.from(await photo.arrayBuffer())).metadata()
    assert.equal(pixels.format, 'webp')
    assert.equal(pixels.exif, undefined)
    return Response.json({ data: [{ b64_json: source.toString('base64') }] })
  }
  const result = await editRoomPhoto(config, new Blob([source]), 'Pale oak', undefined, mock)
  assert.equal(calls, 1)
  assert.equal((await sharp(result).metadata()).format, 'webp')
  assert.ok(result.length > 100)
  await assert.rejects(
    editRoomPhoto(config, new Blob(['not a photo']), undefined, undefined, mock),
    (e) => e instanceof Problem && e.status === 400
  )
  assert.equal(calls, 1)
})

test('Image provider failure never echoes a private response or retries the billable request', async () => {
  const source = new Blob([readFileSync('public/collection.webp')])
  const config = { key: 'local-test-secret', model: 'gpt-image-2' as const }
  const fail = (e: unknown) =>
    e instanceof Problem && e.status === 502 && !e.message.includes('private provider detail')
  let calls = 0
  await assert.rejects(
    editRoomPhoto(config, source, undefined, undefined, async () => {
      calls++
      return Response.json({ error: 'private provider detail' }, { status: 429 })
    }),
    fail
  )
  assert.equal(calls, 1)
  await assert.rejects(
    editRoomPhoto(config, source, undefined, undefined, async () =>
      Response.json({ data: [{ b64_json: 'not an image' }] })
    ),
    fail
  )
  await assert.rejects(
    editRoomPhoto(
      config,
      source,
      undefined,
      undefined,
      async () => new Response(new Uint8Array(4050001))
    ),
    fail
  )
})

test('Postgres quota persistently meters both scopes, only from an authenticated customer server request', async () => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated;
create schema auth;create schema storage;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema auth,storage to authenticated,anon;`)
    await db.exec(readFileSync('supabase/schema.sql', 'utf8'))
    await db.exec(
      readFileSync('supabase/migrations/20261222013912_homefit_room_preview_budget.sql', 'utf8')
    )
    await db.exec(
      "insert into hf_private.app_key values(true,encode(sha256(convert_to('test','UTF8')),'hex'));"
    )
    const alice = fixed(1001),
      bob = fixed(1002),
      worker = fixed(1003)
    for (const [person, role] of [
      [alice, 'customer'],
      [bob, 'customer'],
      [worker, 'worker'],
    ]) {
      await db.query('insert into auth.users values ($1)', [person])
      await db.query('insert into public.hf_profiles (id,data) values ($1,$2)', [
        person,
        JSON.stringify({ id: person, role, active: true, approval: 'Approved' }),
      ])
    }
    const as = async (actor: string, secret: boolean) =>
      db.exec(
        `reset role; set role authenticated; set "test.uid"='${actor}'; set "request.headers"='{"x-homefit-server":"${secret ? 'test' : 'no'}"}';`
      )
    const reserve = async () =>
      (await db.query<{ pass: boolean }>('select public.hf_reserve_room_preview() as pass')).rows[0].pass
    await db.exec('set role anon; set "request.headers"=\'{}\';')
    await assert.rejects(reserve, /permission denied/)
    await as(alice, false)
    await assert.rejects(reserve, /authenticated customer/)
    await as(worker, true)
    await assert.rejects(reserve, /authenticated customer/)
    await as(alice, true)
    assert.equal(await reserve(), true)
    assert.equal(await reserve(), true)
    assert.equal(await reserve(), false)
    await as(bob, true)
    assert.equal(await reserve(), true)
    await db.exec('reset role;')
    const global = await db.query<{ used: number }>(
      "select used from hf_private.room_preview_budget where account_id='00000000-0000-0000-0000-000000000000'::uuid"
    )
    assert.equal(global.rows[0].used, 3, 'an exhausted account does not consume global budget')
    await db.exec(
      "update hf_private.room_preview_budget set used=20 where account_id='00000000-0000-0000-0000-000000000000'::uuid"
    )
    await as(bob, true)
    assert.equal(await reserve(), false)
    await db.exec('reset role;')
    const member = await db.query<{ used: number }>(
      'select used from hf_private.room_preview_budget where account_id=$1',
      [bob]
    )
    assert.equal(member.rows[0].used, 1, 'global exhaustion does not consume personal budget')
  } finally {
    await db.close()
  }
})

test('Workers Free editing sends one bounded, metadata-free photo with the user’s direction', async () => {
  const env = { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_WORKERS_AI_TOKEN: 'fixture' }
  assert.equal(roomPreviewSettings(env), null)
  const settings = roomPreviewSettings({ ...env, HOMEFIT_FREE_IMAGE_TRIAL: '1' })
  assert.ok(settings && 'provider' in settings && settings.provider === 'cloudflare')
  const source = readFileSync('public/lounge.webp')
  const output = await sharp(source).resize(200, 150).jpeg().toBuffer()
  let calls = 0
  const result = await editRoomPhoto(
    settings,
    new Blob([source]),
    'Lighten the furniture',
    undefined,
    async (url, request) => {
      calls++
      assert.equal(
        String(url),
        'https://api.cloudflare.com/client/v4/accounts/' +
          env.CLOUDFLARE_ACCOUNT_ID +
          '/ai/run/@cf/black-forest-labs/flux-2-klein-4b'
      )
      assert.equal(new Headers(request?.headers).get('authorization'), 'Bearer fixture')
      assert.equal(request?.redirect, 'error')
      assert.equal(request?.cache, 'no-store')
      const form = request?.body
      assert.ok(form instanceof FormData)
      assert.deepEqual([...form.keys()].sort(), ['height', 'input_image_0', 'prompt', 'width'])
      const photo = form.get('input_image_0')
      assert.ok(photo instanceof File)
      const metadata = await sharp(Buffer.from(await photo.arrayBuffer())).metadata()
      assert.equal(metadata.format, 'png')
      assert.ok(metadata.width < 512 && metadata.height < 512)
      assert.equal(metadata.exif, undefined)
      assert.match(String(form.get('prompt')), /Lighten the furniture/)
      return Response.json({ success: true, result: { image: output.toString('base64') } })
    }
  )
  assert.equal(calls, 1)
  const out = await sharp(result).metadata()
  assert.equal(out.format, 'webp')
  assert.equal(out.width, 200)
  await assert.rejects(
    editRoomPhoto(settings, new Blob([source]), '', undefined, async () =>
      Response.json({ secret: 'not visible' }, { status: 429 })
    ),
    (e) => e instanceof Problem && e.status === 502 && !e.message.includes('not visible')
  )
})
