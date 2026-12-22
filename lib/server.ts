import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { z } from 'zod'
import { accounts, seed } from './seed'
import { delta } from './delta'
import { roomPreviewSettings } from './room-preview'
import { localShowcaseEnabled } from './site-mode'
import { profile, view } from './actions'
import { get, now, Problem, requireThat, State } from './types'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  token = process.env.HOMEFIT_SERVER_KEY
export const hosted = !!(url && key && token)
const headers = { 'x-homefit-server': token || '' }
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const opts = {
  httpOnly: true,
  sameSite: 'lax',
  secure: !!process.env.VERCEL,
  path: '/',
  maxAge: 3600 * 24 * 7,
} as const
const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { headers },
}
export async function supabase() {
  requireThat(hosted, 'Supabase is not configured. Use a demo profile.', 503)
  const jar = await cookies()
  return createServerClient(url!, key!, {
    global: { headers },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (changes) => {
        try {
          changes.forEach(({ name, value, options }) =>
            jar.set(name, value, {
              ...options,
              httpOnly: true,
              secure: opts.secure || options.secure,
              sameSite: 'lax',
            })
          )
        } catch {
          /* Server components read only. API requests refresh cookies. */
        }
      },
    },
  })
}
function local() {
  requireThat(!process.env.VERCEL, 'Configure Supabase before deploying.', 503)
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite')
  mkdirSync('.homefit', { recursive: true })
  const db = new DatabaseSync('.homefit/demo.sqlite')
  db.exec(
    'create table if not exists demo (id text primary key, data text not null,rev integer not null,updated_at text not null)'
  )
  return db
}
type Snapshot = { data: State; rev: number }
async function guest(workspace: string) {
  const store = hosted ? createClient(url!, key!, options) : null
  const k = hash(workspace)
  let result: Snapshot | null
  if (store) {
    const { data, error } = await store.from('hf_demos').select('rev,data').eq('id', k).maybeSingle()
    if (error) throw new Problem('Cannot load the demo database. Check the server configuration.', 503)
    result = data
  } else {
    const db = local()
    try {
      const row = db.prepare('select * from demo where id=?').get(k)
      result = row ? { rev: Number(row.rev), data: JSON.parse(String(row.data)) } : null
    } finally {
      db.close()
    }
  }
  const rev = result?.rev ?? 0
  const s = result?.data ?? seed()
  async function commit() {
    requireThat(
      Buffer.byteLength(JSON.stringify(s)) < 3500000,
      'Demo workspace is full. Use a fresh browser session or a real account.',
      400
    )
    const values = { data: s, rev: rev + 1, updated_at: now() }
    if (store) {
      const q = rev
        ? store.from('hf_demos').update(values).eq('id', k).eq('rev', rev)
        : store.from('hf_demos').insert({ ...values, id: k })
      const { error, data } = await q.select('rev')
      requireThat(
        !error && data?.length,
        'The workspace changed or could not be saved. Refresh and retry.',
        409
      )
      if (!rev)
        await store
          .from('hf_demos')
          .delete()
          .lt('updated_at', new Date(Date.now() - 14 * 86400000).toISOString())
    } else {
      const db = local()
      try {
        const info = rev
          ? db
              .prepare('update demo set data=?,rev=rev+1,updated_at=? where id=? and rev=?')
              .run(JSON.stringify(s), now(), k, rev)
          : db.prepare('insert into demo values (?,?,1,?)').run(k, JSON.stringify(s), now())
        requireThat(info.changes, 'Refresh and try again.', 409)
      } finally {
        db.close()
      }
    }
  }
  return { s, commit, rev }
}
export async function demoSignIn(which: string) {
  requireThat(localShowcaseEnabled(), 'Demo profiles are no longer available.', 403)
  const jar = await cookies()
  const actor = get(
    accounts.map((a) => ({ ...a, id: a.key })),
    which
  )
  const workspace = jar.get('hf_workspace')?.value || randomBytes(32).toString('hex')
  requireThat(/^[a-f0-9]{64}$/.test(workspace))
  const { s, commit, rev } = await guest(workspace)
  const person = get(s.profiles, actor.id)
  requireThat(person.active, 'Suspended in this demo. Reactivate from Admin.')
  if (!rev) await commit()
  jar.set('hf_workspace', workspace, opts)
  jar.set('hf_actor', actor.key, opts)
  return person.role
}
export async function session() {
  const jar = await cookies()
  const actor = jar.get('hf_actor')?.value,
    workspace = jar.get('hf_workspace')?.value
  if (
    localShowcaseEnabled() &&
    actor &&
    workspace &&
    /^[a-f0-9]{64}$/.test(workspace) &&
    accounts.some((x) => x.key === actor)
  ) {
    const { s, commit, rev } = await guest(workspace)
    requireThat(rev, 'Your demo session has expired.', 401)
    const me = get(s.profiles, actor)
    requireThat(me.active, 'Account suspended.', 403)
    return { s, me, demo: true, commit, client: null, identity: hash(workspace) }
  }
  requireThat(hosted, 'Sign in to continue.', 401)
  const client = await supabase()
  const {
    data: { user },
  } = await client.auth.getUser()
  requireThat(user, 'Sign in to continue.', 401)
  const load = async () => {
    const { data, error } = await client.rpc('hf_read')
    if (error || !data)
      throw new Problem('Unable to load your workspace. Check the database setup.', 503)
    return data as State
  }
  let s = await load()
  if (!s.profiles.some((x) => x.id === user.id)) {
    const meta = user.user_metadata
    const p = profile(
      user.id,
      z.string().trim().min(1).max(100).catch('Homeowner').parse(meta.name),
      user.email || '',
      meta.application === 'worker'
    )
    const { error } = await client.rpc('hf_commit', { changes: [{ table: 'profiles', after: p }] })
    if (error && error.code !== '23505')
      throw new Problem('Account setup failed. Check the database configuration.', 503)
    s = await load()
  }
  const me = get(s.profiles, user.id)
  requireThat(me.active, 'Account suspended.', 403)
  const before = structuredClone(s)
  async function commit() {
    const changes = delta(before, s)
    if (!changes.length) return
    const { error } = await client.rpc('hf_commit', { changes })
    if (error) throw new Problem('The update could not be saved. Refresh and try again.', 409)
  }
  return { s, me, demo: false, commit, client, identity: me.id }
}
export type Context = Awaited<ReturnType<typeof session>>
export const display = (c: Context) => {
  const settings = !c.demo && c.me.role === 'customer' ? roomPreviewSettings() : null
  return {
    ...view(c.s, c.me, c.demo),
    redesign: !!settings,
    redesignProvider: settings
      ? (('provider' in settings ? 'Cloudflare' : 'OpenAI') as 'Cloudflare' | 'OpenAI')
      : undefined,
  }
}
const hits = new Map<string, number[]>()
export function throttle(key: string, max = 12) {
  const t = Date.now()
  const list = (hits.get(key) ?? []).filter((n) => n > t - 60000)
  requireThat(list.length < max, 'Too many requests. Please wait a minute.', 429)
  hits.set(key, [...list, t])
  if (hits.size > 5000) for (const [k, v] of hits) if (v.at(-1)! < t - 60000) hits.delete(k)
}
export function checkRequest(req: Request, limit = 60000) {
  const origin = req.headers.get('origin')
  requireThat(
    origin && new URL(origin).host === req.headers.get('host') && req.headers.get('x-homefit') === '1',
    'Request origin could not be verified.'
  )
  requireThat(Number(req.headers.get('content-length') ?? 0) <= limit, 'File or request too large.', 413)
}
export function failure(e: unknown) {
  if (e instanceof z.ZodError) {
    const issue = e.issues[0]
    return Response.json(
      { error: [issue.path.join(' '), issue.message].filter(Boolean).join(' · ') },
      { status: 400 }
    )
  }
  return Response.json(
    { error: e instanceof Problem ? e.message : 'Could not complete this request. Please try again.' },
    { status: e instanceof Problem ? e.status : 500 }
  )
}
