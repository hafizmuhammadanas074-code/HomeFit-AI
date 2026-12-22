'use client'
import { useCallback, useEffect, useState, useRef } from 'react'
import {
  LayoutGrid,
  FolderOpen,
  Sparkles,
  Armchair,
  ShoppingBag,
  ClipboardList,
  Bell,
  UserRound,
  HardHat,
  Users,
  Wallet,
  MessageSquare,
  Settings2,
  Menu,
  LogOut,
  X,
  RefreshCw,
  ArrowRight,
  Plus,
  Check,
  ChevronRight,
  TriangleAlert,
  Calculator,
} from 'lucide-react'
import { View, Role, Room, getPlan, dateText, pkr } from '@/lib/types'
import { Brand, RoomArt, Empty, send, problem, Field } from './ui'
import { Context, Form, useSpace } from './context'
import { RoomEditor, Studio } from './Studio'
import { Shop, Shopping } from './Shop'
import { Jobs, RequestForm } from './Jobs'
import { Admin } from './Admin'
import { RenovationEstimate } from './RenovationEstimate'
import { AITrial } from './AITrial'
const menu = {
  dashboard: ['Dashboard', LayoutGrid],
  projects: ['My projects', FolderOpen],
  studio: ['Design studio', Sparkles],
  estimate: ['Cost estimator', Calculator],
  shop: ['Catalogue', Armchair],
  shopping: ['Shopping list', ShoppingBag],
  jobs: ['Quotes & bookings', ClipboardList],
  notifications: ['Notifications', Bell],
  profile: ['Profile', UserRound],
  support: ['Support', MessageSquare],
  customers: ['Customers', Users],
  workers: ['Workers', HardHat],
  products: ['Products', Armchair],
  services: ['Services', Settings2],
  payments: ['Payments', Wallet],
  new: ['New project', FolderOpen],
  add: ['New room', Plus],
  request: ['Request a quote', ClipboardList],
} as const
type Tab = keyof typeof menu
const secondaryTools = new Set<Tab>(['estimate', 'shop', 'shopping', 'notifications', 'support'])
const navigation: Record<Role, Tab[]> = {
  customer: [
    'dashboard',
    'projects',
    'studio',
    'estimate',
    'shop',
    'shopping',
    'jobs',
    'notifications',
    'profile',
    'support',
  ],
  worker: ['dashboard', 'jobs', 'notifications', 'profile', 'support'],
  admin: [
    'dashboard',
    'customers',
    'workers',
    'products',
    'services',
    'jobs',
    'projects',
    'payments',
    'support',
    'profile',
  ],
}
export default function Desk({ initial }: { initial: View }) {
  const [v, setV] = useState(initial),
    [tab, setTab] = useState<Tab>('dashboard'),
    [active, setActive] = useState(''),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState(''),
    [error, setError] = useState('')
  const me = v.me,
    role = me.role,
    nav = navigation[role],
    db = v.db,
    room = db.rooms.find((x) => x.id === active) || db.rooms[0]
  const sequence = useRef(0)
  const go = useCallback(
    (next: string, id?: string) => {
      if (id) {
        setActive(id)
        sessionStorage.setItem('room-' + me.id, id)
      }
      location.hash = next
      setOpen(false)
      setError('')
      window.scrollTo(0, 0)
    },
    [me.id]
  )
  useEffect(() => {
    function read() {
      const t = location.hash.slice(1) as Tab
      setTab(
        nav.includes(t) || (role === 'customer' && ['new', 'add', 'request'].includes(t))
          ? t
          : 'dashboard'
      )
      setActive(sessionStorage.getItem('room-' + me.id) || '')
      setOpen(false)
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [nav, me.id, role])
  useEffect(() => {
    const timer = setTimeout(() => setToast(''), 2800)
    return () => clearTimeout(timer)
  }, [toast])
  async function run(data: Record<string, unknown> | FormData, msg = 'Saved') {
    if (busy) return
    setBusy(true)
    setError('')
    setToast('')
    sequence.current++
    try {
      const result = await send(
        data instanceof FormData ? 'media' : 'workspace',
        data instanceof FormData ? data : { ...data, actor: me.id }
      )
      setV(result.state)
      setToast(msg)
      return result.key || 'ok'
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  const refresh = useCallback(async () => {
    if (busy) return
    const n = ++sequence.current
    try {
      const next = await send('workspace')
      if (n !== sequence.current) return
      if (next.me.id !== me.id || next.me.role !== role) location.reload()
      else setV(next)
    } catch (e) {
      setError(problem(e))
    }
  }, [busy, me.id, role])
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) void refresh()
    }, 35000)
    return () => clearInterval(t)
  }, [refresh])
  const total = db.notifications.filter((n) => !n.read).length
  const selectRoom = role === 'customer' && ['shop', 'shopping', 'request', 'studio'].includes(tab)
  const title = tab === 'dashboard' ? 'Welcome, ' + me.name.split(' ')[0] : menu[tab][0]
  const logout = async () => {
    try {
      await send('auth', { type: 'logout' })
      location.assign('/' + (v.demo ? '?sign=demo' : ''))
    } catch (e) {
      setError(problem(e))
    }
  }
  function renderNav(keys: Tab[]) {
    return keys.map((key) => {
      const [text, Icon] = menu[key]
      return (
        <button className={tab === key ? 'active' : ''} key={key} onClick={() => go(key)}>
          <Icon size={19} />
          {text}
          {key === 'notifications' && total > 0 && <b>{total}</b>}
        </button>
      )
    })
  }
  return (
    <Context.Provider value={{ v, go, room, run, busy, refresh }}>
      <div className="desk">
        <aside className={open ? 'open' : ''}>
          <div className="between">
            <Brand />
            <button className="icon mobile" aria-label="Close menu" onClick={() => setOpen(false)}>
              <X />
            </button>
          </div>
          <div className="kicker">
            {v.demo ? 'Demo · ' : ''}
            {role} portal
          </div>
          <nav aria-label="Workspace navigation">
            {renderNav(nav.filter((key) => role !== 'customer' || !secondaryTools.has(key)))}
            {role === 'customer' && (
              <details className="hf-more-tools" open={secondaryTools.has(tab) || undefined}>
                <summary>More tools</summary>
                {renderNav(nav.filter((key) => secondaryTools.has(key)))}
              </details>
            )}
          </nav>
          <div className="identity">
            <div className="row">
              <span className="avatar">{me.name[0]}</span>
              <div>
                <b>{me.name}</b>
                <small>{me.city || role}</small>
              </div>
            </div>
            <button className="link" onClick={logout}>
              <LogOut size={16} />
              {v.demo ? 'Switch demo profile' : 'Sign out'}
            </button>
            {v.demo && (
              <a className="link" href="/showcase">
                Project Showcase
              </a>
            )}
          </div>
        </aside>
        {open && (
          <button className="scrim" aria-label="Dismiss navigation" onClick={() => setOpen(false)} />
        )}
        <div className="workspace">
          <header className="between">
            <button className="icon mobile" aria-label="Open menu" onClick={() => setOpen(true)}>
              <Menu />
            </button>
            <div className="row">
              <span className="dot" />
              <small>{v.demo ? 'Demo workspace · fictional data only' : role + ' workspace'}</small>
            </div>
            <div className="row">
              <button
                className="icon"
                title="Refresh workspace"
                aria-label="Refresh workspace"
                onClick={() => refresh()}
              >
                <RefreshCw size={17} />
              </button>
              {role !== 'admin' && (
                <button
                  className="icon"
                  title="Notifications"
                  aria-label="Notifications"
                  onClick={() => go('notifications')}
                >
                  <Bell size={19} />
                  {total > 0 && <i />}
                </button>
              )}
              <button className="avatar" title="Profile" onClick={() => go('profile')}>
                {me.name[0]}
              </button>
            </div>
          </header>
          <main className="content">
            <div className="between heading">
              <h1>{title}</h1>
              {selectRoom && room && (
                <select
                  aria-label="Current room"
                  className="roomChoose"
                  value={room.id}
                  onChange={(e) => go(tab, e.target.value)}
                >
                  {db.rooms.map((r, i) => (
                    <option key={r.id} value={r.id}>
                      {db.projects.find((p) => p.id === r.project)?.name} · {r.type} #{i + 1}
                    </option>
                  ))}
                </select>
              )}
              {role === 'customer' && ['dashboard', 'projects'].includes(tab) && (
                <button className="btn" onClick={() => go('new')}>
                  <Plus size={18} /> New project
                </button>
              )}
            </div>
            {role === 'customer' && ['dashboard', 'new', 'studio', 'shopping'].includes(tab) && (
              <div className="hf-workspace-guide">
                <b>
                  {tab === 'dashboard'
                    ? 'Start with one room'
                    : tab === 'new'
                      ? 'Step 1 · Describe your room'
                      : tab === 'studio'
                        ? 'Step 2 · Design, analyse, refine'
                        : 'Step 3 · Plan what to buy'}
                </b>
                <p>
                  {tab === 'dashboard'
                    ? 'Create a project or open a saved room to compare three designs and costs.'
                    : tab === 'new'
                      ? 'Have your measurements and budget handy. You can add a photo later.'
                      : tab === 'studio'
                        ? 'Choose a plan that fits your budget, then save items or request a quote.'
                        : 'Review your selected items or request a quote when you’re ready.'}
                </p>
                {tab === 'studio' && (
                  <div className="hf-comparison-links">
                    <a className="link" href="/photo-studio">
                      Try the sample Photo Studio
                    </a>
                    <a className="link" href="/model-lab">
                      See how products are ranked
                    </a>
                  </div>
                )}
              </div>
            )}
            {role === 'worker' && (
              <div className="notice">
                Provider application · {me.approval}.{' '}
                {me.approval !== 'Approved'
                  ? 'Complete your profile. Only approved workers can receive assignments.'
                  : 'Only your assigned requests appear here.'}
              </div>
            )}
            {selectRoom && !room ? (
              <Empty>
                Start with a project and room.
                <button className="btn" onClick={() => go('new')}>
                  Create project
                </button>
              </Empty>
            ) : tab === 'profile' ? (
              <Profile />
            ) : tab === 'support' ? (
              <Support />
            ) : tab === 'notifications' ? (
              <Notifications />
            ) : tab === 'jobs' ? (
              <Jobs />
            ) : role === 'admin' ? (
              <Admin page={tab} />
            ) : role === 'worker' ? (
              <>
                <Stats
                  data={['Assigned', 'Quoted', 'In progress', 'Completed'].map((k) => [
                    k,
                    db.jobs.filter((j) => j.status === k).length,
                  ])}
                />
                <Jobs />
              </>
            ) : tab === 'new' || tab === 'add' ? (
              <RoomEditor key={tab} add={tab === 'add'} />
            ) : tab === 'studio' ? (
              <Studio key={room?.id} />
            ) : tab === 'estimate' ? (
              <RenovationEstimate />
            ) : tab === 'shop' ? (
              <Shop key={room?.id} />
            ) : tab === 'shopping' ? (
              <Shopping key={room?.id} />
            ) : tab === 'request' ? (
              <RequestForm key={room?.id} />
            ) : (
              <Home all={tab === 'projects'} />
            )}
            <footer>
              <small>
                Illustrative products, stock and PKR estimates. Always confirm site conditions, rates and
                availability.
              </small>
            </footer>
          </main>
        </div>
        {(toast || busy || error) && (
          <div role={error ? 'alert' : 'status'} className={'toast ' + (error ? 'fail' : '')}>
            {error ? (
              <TriangleAlert size={18} />
            ) : busy ? (
              <RefreshCw className="spin" size={18} />
            ) : (
              <Check size={18} />
            )}
            {error || (busy ? 'Saving changes…' : toast)}
            {error && (
              <button onClick={() => setError('')} aria-label="Dismiss">
                <X size={16} />
              </button>
            )}
          </div>
        )}
      </div>
    </Context.Provider>
  )
}
export function Stats({ data }: { data: [string, number | string][] }) {
  return (
    <div className="stats">
      {data.map(([label, value]) => (
        <article key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </article>
      ))}
    </div>
  )
}
function Home({ all }: { all: boolean }) {
  const {
    v: { db, me },
    go,
  } = useSpace()
  return (
    <div className="stack">
      {!me.city && (
        <div className="notice between">
          Add your household size, city and preferences to personalise designs.
          <button className="link" onClick={() => go('profile')}>
            Set up profile <ArrowRight size={16} />
          </button>
        </div>
      )}
      {!all && (
        <Stats
          data={[
            ['Home projects', db.projects.length],
            ['Saved designs', db.proposals.length],
            [
              'Open requests',
              db.jobs.filter((j) => !['Completed', 'Cancelled'].includes(j.status)).length,
            ],
            ['Shopping list', db.picks.filter((i) => i.kind === 'List').length],
          ]}
        />
      )}
      {!db.projects.length && (
        <Empty>
          <h2>Let’s plan your first room</h2>
          <p>Have your measurements and a rough budget ready.</p>
          <button className="btn" onClick={() => go('new')}>
            Add a project
          </button>
        </Empty>
      )}
      {[...db.projects].reverse().map((p) => (
        <section key={p.id}>
          <div className="between mb-4">
            <div>
              <h2>{p.name}</h2>
              <small>
                {p.city} · {p.scope} · {p.timeline} · {pkr(p.budget)}
              </small>
            </div>
            <button
              className="link"
              onClick={() => go('add', db.rooms.find((x) => x.project === p.id)?.id)}
            >
              <Plus size={16} /> Add room
            </button>
          </div>
          <div className="stack">
            {db.rooms
              .filter((r) => r.project === p.id)
              .map((r, i) => (
                <RoomCard r={r} key={r.id} number={i + 1} />
              ))}
          </div>
        </section>
      ))}
      {!all && (
        <div className="split">
          <article className="panel">
            <div className="between">
              <h3>Quotes & bookings</h3>
              <button className="link" onClick={() => go('jobs')}>
                View all <ChevronRight size={16} />
              </button>
            </div>
            {!db.jobs.length && <p>No requests yet.</p>}
            {db.jobs
              .slice(-3)
              .reverse()
              .map((j) => (
                <div className="line between" key={j.id}>
                  <div>
                    {j.service}
                    <small>{j.when}</small>
                  </div>
                  <span className="pill">{j.status}</span>
                </div>
              ))}
          </article>
          <article className="panel">
            <h3>Recent activity</h3>
            <Notifications compact />
          </article>
        </div>
      )}
    </div>
  )
}
function RoomCard({ r, number }: { r: Room; number: number }) {
  const {
      v: { db },
      go,
    } = useSpace(),
    p = getPlan(db, r),
    tasks = db.tasks.filter((t) => t.plan === p?.id),
    done = tasks.filter((t) => t.done).length
  return (
    <article className="panel roomCard">
      <RoomArt room={r.type}>
        <span>Inspiration</span>
      </RoomArt>
      <div className="stack tight">
        <small>
          ROOM 0{number} · {r.length} × {r.width} {r.unit} · {r.style}
        </small>
        <h3>{r.type}</h3>
        {p ? (
          <>
            <p>{p.summary}</p>
            <progress value={done} max={tasks.length || 1} />
            <small>
              {done} of {tasks.length} stages complete · {p.tasks[done]?.title || 'All stages complete'}
            </small>
            <b>
              {p.tier} · {pkr(p.cost.total)}
            </b>
          </>
        ) : (
          <p>{r.brief || 'Your room is ready for design.'}</p>
        )}
        <div className="row">
          <button className="btn small" onClick={() => go('studio', r.id)}>
            Open studio <ArrowRight size={16} />
          </button>
          <button className="link" onClick={() => go('shop', r.id)}>
            Find furniture
          </button>
        </div>
      </div>
    </article>
  )
}
function Profile() {
  const {
    v: { me },
    run,
  } = useSpace()
  return (
    <div className="stack">
      <Form
        className="panel stack"
        onSave={(d) =>
          run({ type: 'profile', data: { ...me, ...d, household: Number(d.household || me.household) } })
        }
      >
        <h3>{me.role} profile</h3>
        <div className="split">
          <Field name="name" label="Full name" required def={me.name} />
          <Field name="city" label="City / service area" required def={me.city} />
          <Field name="contact" label="Contact details" def={me.contact} />
          <Field name="language" label="Preferred language" def={me.language} required />
        </div>
        {me.role === 'customer' && (
          <>
            <Field
              name="household"
              label="Household size"
              type="number"
              min={1}
              max={50}
              def={me.household}
              required
            />
            <Field
              type="textarea"
              name="preferences"
              label="Lifestyle and design preferences"
              def={me.preferences}
            />
          </>
        )}
        {me.role === 'worker' && (
          <>
            <Field name="skills" label="Service category & skills" def={me.skills} />
            <Field name="experience" label="Experience" def={me.experience} />
            <Field name="availability" label="Availability & preferred jobs" def={me.availability} />
            <Field name="rate" label="Indicative rate or quote preference" def={me.rate} />
          </>
        )}
        <button className="btn">Save profile</button>
      </Form>
      {me.role === 'customer' && <AITrial profile />}
    </div>
  )
}
function Notifications({ compact = false }: { compact?: boolean }) {
  const {
    v: { db },
    run,
  } = useSpace()
  return (
    <div className={compact ? '' : 'panel'}>
      {!compact && db.notifications.some((n) => !n.read) && (
        <button className="link" onClick={() => run({ type: 'read' })}>
          Mark all read
        </button>
      )}
      {!db.notifications.length && <p>You’re up to date.</p>}
      {db.notifications
        .slice()
        .reverse()
        .slice(0, compact ? 3 : undefined)
        .map((n) => (
          <div className="line" key={n.id}>
            {!n.read && <span className="dot" />} {n.body}
            <small>{dateText(n.at)}</small>
          </div>
        ))}
    </div>
  )
}
function Support() {
  const {
    v: { db, me },
    run,
  } = useSpace()
  return (
    <div className="stack">
      {me.role !== 'admin' && (
        <Form
          className="panel stack"
          onSave={async (d, f) => {
            if (await run({ type: 'ticket', body: d.body })) f.reset()
          }}
        >
          <Field name="body" type="textarea" label="Describe your question or complaint" required />
          <button className="btn">Send to admin</button>
        </Form>
      )}
      {db.tickets.length === 0 && <Empty>No support tickets.</Empty>}
      {db.tickets
        .slice()
        .reverse()
        .map((t) => (
          <article className="panel" key={t.id}>
            <small>
              {dateText(t.at)} · {db.profiles.find((p) => p.id === t.owner)?.name}
            </small>
            <p>{t.body}</p>
            {t.reply ? (
              <b>Reply · {t.reply}</b>
            ) : me.role === 'admin' ? (
              <Form onSave={(d) => run({ type: 'reply', id: t.id, reply: d.reply })}>
                <Field name="reply" label="Response" required />
                <button className="btn">Reply & close</button>
              </Form>
            ) : (
              <small>Waiting for a reply</small>
            )}
          </article>
        ))}
    </div>
  )
}
