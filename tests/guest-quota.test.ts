import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { guestNetwork, type GuestFeature } from '../lib/guest-quota'
import { profile } from '../lib/actions'

test('guest quota accepts one proxy-client address and normalizes IPv6 privacy addresses', () => {
  const req = (value: string) => ({ headers: new Headers({ 'x-vercel-forwarded-for': value }) })
  assert.equal(guestNetwork(req('192.0.2.10')), '192.0.2.10')
  assert.equal(guestNetwork(req('::ffff:192.0.2.10')), '192.0.2.10')
  assert.equal(guestNetwork(req('2001:0db8:0:000a:0:0:0:123')), '2001:db8:0:a::/64')
  assert.equal(guestNetwork(req('2001:db8::a:abcd:5678:0:1')), '2001:db8:0:a::/64')
  assert.equal(guestNetwork(req('192.0.2.10, 192.0.2.11')), null)
  assert.equal(guestNetwork(req('fe80::1%eth0')), null)
  assert.equal(guestNetwork({ headers: new Headers({ 'x-real-ip': '192.0.2.10' }) }), null)
})

test('database enforces one guest reservation per browser, a shared network cap, and a separate signed-in allowance', async () => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql as
        $$select nullif(current_setting('test.uid',true),'')::uuid$$;
      create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security;
      create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
      grant usage on schema auth,storage to authenticated,anon;`)
    await db.exec(readFileSync('supabase/schema.sql', 'utf8'))
    await db.exec(readFileSync('supabase/migrations/20261222033426_homefit_ai_trial.sql', 'utf8'))
    await db.exec(readFileSync('supabase/migrations/20261222052000_homefit_design_chat.sql', 'utf8'))
    await db.exec(
      "insert into hf_private.app_key values(true,encode(sha256(convert_to('test','UTF8')),'hex'));"
    )
    const owner = '10000000-0000-4000-8000-000000000001'
    const other = '10000000-0000-4000-8000-000000000002'
    const pending = '10000000-0000-4000-8000-000000000003'
    for (const person of [
      profile(owner, 'Owner', ''),
      profile(other, 'Other', ''),
      profile(pending, 'Pending', '', true),
    ]) {
      await db.query('insert into auth.users values ($1)', [person.id])
      await db.query('insert into public.hf_profiles(id,data) values ($1,$2)', [person.id, person])
    }
    const as = (user: string | null, trusted = true) =>
      db.exec(`reset role; set role ${user ? 'authenticated' : 'anon'};
      set "test.uid"='${user ?? ''}'; set "request.headers"='{"x-homefit-server":"${trusted ? 'test' : 'no'}"}';`)
    const hash = (n: number) => n.toString(16).padStart(64, '0')
    const trial = async (
      feature: GuestFeature,
      reserve: boolean,
      browser: number | null = null,
      network: number | null = null
    ) =>
      (
        await db.query<{
          quota: { reserved: boolean; remaining: number; dailyLimit: number; limitReason: string | null }
        }>('select public.hf_ai_trial($1,$2,$3,$4) as quota', [
          feature,
          reserve,
          browser === null ? null : hash(browser),
          network === null ? null : hash(network),
        ])
      ).rows[0].quota
    await as(null, false)
    await assert.rejects(trial('recognition', true, 1, 10), /server only/)
    await assert.rejects(db.query('select * from hf_private.ai_trial_usage'), /permission denied/)
    await as(null)
    await assert.rejects(trial('recognition', true), /invalid guest identity/)
    assert.deepEqual(await trial('recognition', false, 1, 10), {
      remaining: 1,
      dailyLimit: 1,
      reserved: false,
      limitReason: null,
    })
    const sameBrowser = await Promise.all([
      trial('recognition', true, 1, 10),
      trial('recognition', true, 1, 10),
    ])
    assert.equal(sameBrowser.filter((result) => result.reserved).length, 1)
    assert.equal((await trial('recognition', false, 1, 10)).remaining, 0)
    assert.equal((await trial('recognition', true, 1, 11)).reserved, false)
    assert.equal((await trial('recognition', true, 2, 10)).reserved, true)
    assert.equal((await trial('recognition', true, 3, 10)).reserved, true)
    assert.equal((await trial('recognition', true, 4, 10)).reserved, false)
    assert.equal((await trial('generation', true, 1, 10)).reserved, true)
    for (let i = 4; i <= 12; i++)
      assert.equal((await trial('recognition', true, i + 20, i + 40)).reserved, true)
    assert.equal((await trial('recognition', true, 60, 61)).reserved, false)

    for (let i = 0; i < 4; i++) assert.equal((await trial('chat', true, 1, 10)).reserved, true)
    assert.equal((await trial('chat', true, 1, 11)).limitReason, 'personal')
    assert.equal((await trial('generation', false, 1, 11)).limitReason, 'personal')
    for (let i = 0; i < 4; i++) assert.equal((await trial('chat', true, 2, 10)).reserved, true)
    assert.equal((await trial('chat', true, 3, 10)).limitReason, 'network')
    assert.equal((await trial('chat', false, 3, 11)).remaining, 4)
    for (let i = 0; i < 11; i++)
      assert.equal((await trial('generation', true, i + 100, i + 100)).reserved, true)
    assert.equal((await trial('generation', false, 200, 200)).limitReason, 'guest_pool')

    await as(pending)
    await assert.rejects(trial('recognition', false), /customer required/)
    await as(owner)
    assert.equal((await trial('recognition', false)).remaining, 5)
    for (let i = 0; i < 5; i++) assert.equal((await trial('recognition', true)).reserved, true)
    assert.equal((await trial('recognition', true)).reserved, false)
    assert.equal((await trial('generation', false)).remaining, 2)
    await as(other)
    assert.equal((await trial('recognition', false)).remaining, 5)
    await db.exec(
      "reset role; update hf_private.ai_trial_usage set used=50 where feature='recognition' and scope='all';"
    )
    await as(other)
    assert.equal((await trial('recognition', true)).reserved, false)
    await db.exec('reset role;')
    await db.exec(
      readFileSync('supabase/migrations/20261222052400_homefit_free_image_capacity.sql', 'utf8')
    )
    await as(null)
    assert.equal((await trial('generation', false, 1, 10)).remaining, 9)
    for (let i = 0; i < 9; i++) assert.equal((await trial('generation', true, 1, 10)).reserved, true)
    assert.equal((await trial('generation', true, 1, 11)).limitReason, 'personal')
    for (let browser = 2; browser <= 4; browser++)
      for (let i = 0; i < 10; i++)
        assert.equal((await trial('generation', true, browser, 10)).reserved, true)
    assert.equal((await trial('generation', true, 5, 10)).limitReason, 'network')
    assert.equal((await trial('generation', false, 5, 11)).remaining, 10)
    assert.equal((await trial('chat', false, 3, 11)).remaining, 4)
    await db.exec(
      "reset role; update hf_private.ai_trial_usage set used=139 where feature='generation' and scope in ('all','guests');"
    )
    await as(null)
    assert.equal((await trial('generation', true, 5, 11)).reserved, true)
    assert.equal((await trial('generation', true, 5, 11)).limitReason, 'guest_pool')
    await as(owner)
    assert.equal((await trial('generation', false)).dailyLimit, 25)
    for (let i = 0; i < 10; i++) assert.equal((await trial('generation', true)).reserved, true)
    assert.equal((await trial('generation', true)).limitReason, 'site')
  } finally {
    await db.close()
  }
})
