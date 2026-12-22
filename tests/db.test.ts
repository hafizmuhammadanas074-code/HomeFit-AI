import { PGlite } from '@electric-sql/pglite'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { seed } from '../lib/seed'
import { blank, State, tables } from '../lib/types'
import { delta } from '../lib/delta'
import { act } from '../lib/actions'
test('PostgreSQL schema, seed, RLS and server-only transactional writes', async () => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema auth,storage to authenticated,anon;`)
    await db.exec(readFileSync('supabase/schema.sql', 'utf8'))
    await db.exec(readFileSync('supabase/seed.sql', 'utf8'))
    await db.exec(
      "insert into hf_private.app_key values(true,encode(sha256(convert_to('test','UTF8')),'hex'));"
    )
    const s = seed()
    for (const p of s.profiles) await db.query('insert into auth.users values ($1)', [p.id])
    await db.exec('begin')
    for (const op of delta({ ...blank(), products: s.products, services: s.services }, s))
      await db.query('insert into hf_' + op.table + '(id,data) values($1,$2)', [
        op.after!.id,
        JSON.stringify(op.after),
      ])
    await db.exec('commit')
    const as = async (i: number, secret = true) => {
      await db.exec(
        `set role authenticated;set "test.uid"='${s.profiles[i].id}';set "request.headers"='{"x-homefit-server":"${secret ? 'test' : 'no'}"}';`
      )
    }
    const read = async () =>
      (await db.query<{ hf_read: State }>('select public.hf_read()')).rows[0].hf_read
    const run = async (i: number, action: unknown) => {
      await as(i)
      const state = await read(),
        before = structuredClone(state)
      await act(
        state,
        state.profiles.find((p) => p.id === s.profiles[i].id)!,
        action,
        true
      )
      await db.query('select hf_commit($1)', [JSON.stringify(delta(before, state))])
    }
    await as(0, false)
    assert.equal((await read()).rooms.length, 1)
    assert.equal((await read()).products.length, 37)
    assert.equal((await read()).profiles.length, 1)
    assert.equal(
      (await db.query('update public.hf_profiles set data=data||\'{"role":"admin"}\'::jsonb'))
        .affectedRows,
      0
    )
    await assert.rejects(db.exec("select hf_commit('[]')"))
    await as(3)
    assert.equal((await read()).jobs.length, 0)
    assert.equal((await read()).rooms.length, 0)
    await as(4)
    assert.equal((await read()).profiles.length, 6)
    assert.equal((await read()).messages.length, 0)
    const job = s.jobs[0].id
    await run(2, { type: 'status', job, status: 'Requested' })
    await run(4, { type: 'assign', job, worker: s.profiles[2].id })
    await run(2, { type: 'status', job, status: 'Reviewed' })
    await run(2, { type: 'quote', job, scope: 'Shelving', materials: 2000, labour: 700, days: 2 })
    await as(0)
    assert.equal((await read()).quotes.length, 1)
    await run(0, { type: 'status', job, status: 'Accepted' })
    await run(0, { type: 'generate', room: s.rooms[0].id })
    assert.equal((await read()).proposals.length, 6)
    await as(1)
    assert.equal((await read()).quotes.length, 0)
    await db.exec('reset role;set role anon;set "request.headers"=\'{}\';')
    await assert.rejects(db.exec('select hf_read()'))
    assert.equal((await db.query('select * from hf_demos')).rows.length, 0)
    assert.equal(tables.length, 16)
  } finally {
    await db.close()
  }
})
