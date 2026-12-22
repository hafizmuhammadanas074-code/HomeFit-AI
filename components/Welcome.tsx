'use client'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  Plus,
  Menu,
  X,
  Armchair,
  Paintbrush,
  Ruler,
  Handshake,
  House,
  Sparkles,
  HardHat,
  UserRound,
  ShieldCheck,
} from 'lucide-react'
import { Brand, Modal, RoomArt, Swatches, Field, dataOf, send, problem } from './ui'
import { pkr } from '@/lib/types'
import { AITrial } from './AITrial'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
const ideas = [
  {
    room: 'Living room',
    name: 'Warm minimalism',
    style: 'Modern',
    desc: 'Let a linen sofa anchor the longest wall. Use a low walnut table to leave a clear view of the garden.',
    palette: ['#eee3d3', '#c8ad8a', '#8f6044', '#64674c', '#3c342a'],
    budget: 157000,
    points: [
      [77, 21, 'Cane dome pendant', 7200],
      [29, 59, 'Noor linen sofa', 86500],
      [58, 76, 'Mehr coffee table', 21800],
    ],
  },
  {
    room: 'Bedroom',
    name: 'Earth & linen',
    style: 'Minimalist',
    desc: 'Pair a low bed with a warm throw and compact lighting. Use drawer storage to keep the bedside clear.',
    palette: ['#eee9db', '#d1b89e', '#b37147', '#7f4827', '#584439'],
    budget: 92000,
    points: [
      [18, 64, 'Mitti bedside lamp', 3800],
      [65, 69, 'Dawn queen platform', 67500],
    ],
  },
  {
    room: 'Kitchen',
    name: 'Quiet sage',
    style: 'Scandinavian',
    desc: 'Bring storage to the perimeter with sage cabinet fronts and warm brass hardware. Keep the centre open for food preparation.',
    palette: ['#eeeada', '#b0ab92', '#83866a', '#b88a51', '#53432d'],
    budget: 198000,
    points: [
      [22, 73, 'Bagh floor cabinet', 32800],
      [85, 32, 'Brass bar pull', 850],
    ],
  },
  {
    room: 'Study',
    name: 'The reading nook',
    style: 'Contemporary',
    desc: 'Put the desk beside the window. A tall bookcase makes room for a growing collection without taking over the floor.',
    palette: ['#e6d8c6', '#be895e', '#756541', '#815035', '#422c20'],
    budget: 86000,
    points: [
      [67, 71, 'Fern swivel chair', 17900],
      [26, 69, 'Hunar writing desk', 25300],
    ],
  },
  {
    room: 'Dining room',
    name: 'A table in the sun',
    style: 'Scandinavian',
    desc: 'Round off a small dining corner with a circular oak table, light cane chairs and a single pendant.',
    palette: ['#f0e3cb', '#d8bc96', '#a27b53', '#726f48', '#473520'],
    budget: 119000,
    points: [
      [32, 68, 'Pia dining table', 49200],
      [82, 72, 'Jali cane chair', 9800],
    ],
  },
] as const
const demoPeople = [
  ['Amina Khan', 'Customer · compact bedroom'],
  ['Zain Ali', 'Customer · family lounge'],
  ['Bilal Ahmed', 'Worker · carpenter'],
  ['Sana Malik', 'Worker · designer'],
  ['Hira Shah', 'Admin · operations'],
  ['Omar Raza', 'Worker · pending approval'],
]
const steps = [
  [
    Ruler,
    'Describe your space',
    'Share room dimensions, your budget in PKR and what matters to your household.',
  ],
  [
    Paintbrush,
    'Compare three plans',
    'Compare palettes, layouts and itemised costs. Refine a favourite in the design studio.',
  ],
  [
    Armchair,
    'Choose your pieces',
    'Check furniture dimensions, compare finishes and build a shopping list.',
  ],
  [
    Handshake,
    'Coordinate the work',
    'Request a quote, review labour and material costs, and follow each stage.',
  ],
] as const
const auth = z.object({
  email: z.email('Enter a valid email.'),
  password: z.string().min(8, 'Use at least eight characters.').max(128),
})
export default function Welcome({ hosted }: { hosted: boolean }) {
  const [slide, setSlide] = useState(0),
    [spot, setSpot] = useState(-1),
    [menu, setMenu] = useState(false),
    [gallery, setGallery] = useState(-1),
    [mode, setMode] = useState(''),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(''),
    [start, setStart] = useState(false)
  const idea = ideas[slide]
  const selectedProduct = idea.points[spot]
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(auth) })
  useEffect(() => {
    if (location.search.includes('sign=demo')) setMode('demo')
    else if (location.search.includes('sign=in')) setMode(hosted ? 'signin' : 'demo')
  }, [hosted])
  function open(which: string, fresh = false) {
    setStart(fresh)
    setMode(hosted ? which : 'demo')
    setMsg('')
    setGallery(-1)
    setMenu(false)
  }
  async function login(body: object) {
    setBusy(true)
    setMsg('')
    try {
      const r = await send('auth', body)
      if (r.notice) {
        setMsg(r.notice)
        return
      }
      location.assign(
        '/desk/' +
          r.role +
          (mode === 'signup' ? '#profile' : r.role === 'customer' && start ? '#new' : '')
      )
    } catch (e) {
      setMsg(problem(e))
    } finally {
      setBusy(false)
    }
  }
  function turn(n: number) {
    setSlide((slide + n + ideas.length) % ideas.length)
    setSpot(-1)
  }
  const signup = mode === 'signup'
  return (
    <>
      <header className="top bound">
        <Brand />
        <nav id="welcome-navigation" aria-label="Main navigation" className={menu ? 'open' : ''}>
          {menu && (
            <button className="link mobileNavSignIn" onClick={() => open('signin')}>
              Sign in
            </button>
          )}
          <a className="current" href="#home" onClick={() => setMenu(false)}>
            Home
          </a>
          <a href="#how" onClick={() => setMenu(false)}>
            How it works
          </a>
          <a href="#ideas" onClick={() => setMenu(false)}>
            Explore designs
          </a>
          <button onClick={() => open('demo')}>Try demo</button>
        </nav>
        <div className="row">
          <button className="textbtn signin" onClick={() => open('signin')}>
            Sign in
          </button>
          <button className="btn small" onClick={() => open('signup', true)}>
            Get started <ArrowUpRight size={17} />
          </button>
          <button
            className="icon mobile"
            onClick={() => setMenu(!menu)}
            aria-label={menu ? 'Close navigation' : 'Open navigation'}
            aria-controls="welcome-navigation"
            aria-expanded={menu}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="home">
        <div className="bound hero">
          <div className="intro">
            <div className="kicker">
              <Sparkles size={17} /> Interior planning in PKR
            </div>
            <h1>
              Plan your room.
              <br />
              <em>Make it yours.</em>
            </h1>
            <p>
              Enter your room size, style and budget. Compare three design options with itemised costs,
              pick furniture that fits and request renovation quotes when you’re ready.
            </p>
            <div className="heroActions">
              <button className="btn" onClick={() => open('signup', true)}>
                Start your home project <ArrowRight size={19} />
              </button>
              <button className="heroDemo" onClick={() => open('demo')}>
                Explore the demo <ArrowRight size={16} />
              </button>
            </div>
            <div className="mobileQuickStart">
              <p>See a sample room plan without creating an account.</p>
              <ol aria-label="Plan a room in three steps">
                <li>
                  <span>1</span> Measure your room
                </li>
                <li>
                  <span>2</span> Compare plans
                </li>
                <li>
                  <span>3</span> Shop or get quotes
                </li>
              </ol>
            </div>
          </div>
          <div className="showcaseFrame">
            <div className="showcase">
              <RoomArt room={idea.room} key={slide} className="heroArt" />
              {idea.points.map(([x, y, label, price], i) => (
                <button
                  key={label}
                  aria-label={label}
                  aria-expanded={i === spot}
                  className="spot"
                  style={{ left: x + '%', top: y + '%' }}
                  onClick={() => setSpot(spot === i ? -1 : i)}
                >
                  <Plus size={17} />
                  {spot === i && (
                    <span
                      style={{
                        left: x > 65 ? 'auto' : -16,
                        right: x > 65 ? -12 : 'auto',
                        top: y < 40 ? 43 : 'auto',
                        bottom: y < 40 ? 'auto' : 43,
                      }}
                    >
                      {label}
                      <small>Estimated · {pkr(price)}</small>
                    </span>
                  )}
                </button>
              ))}
              <div className="caption">
                <button onClick={() => setGallery(slide)}>
                  <span>
                    {idea.room} <span> / </span> 0{slide + 1}
                  </span>
                  <strong>{idea.name}</strong>
                </button>
                <div className="row">
                  <button aria-label="Previous design" onClick={() => turn(-1)}>
                    <ArrowLeft />
                  </button>
                  <button aria-label="Next design" onClick={() => turn(1)}>
                    <ArrowRight />
                  </button>
                </div>
              </div>
            </div>
            <p className="showcaseGuide" aria-live="polite">
              {selectedProduct ? (
                <>
                  <b>{selectedProduct[2]}</b> · Est. {pkr(selectedProduct[3])}
                </>
              ) : (
                'Explore the room: tap a + to see an item and its estimated price.'
              )}
            </p>
          </div>
        </div>
        {hosted && <AITrial signIn={() => open('signin')} />}
        <section id="ideas" className="bound gallery">
          <div className="between">
            <h2>Explore by room</h2>
            <button className="link" onClick={() => setGallery(slide)}>
              View collection <ArrowRight size={17} />
            </button>
          </div>
          <div className="ideas">
            {ideas.map((it, i) => (
              <button key={it.room} onClick={() => setGallery(i)}>
                <RoomArt room={it.room} />
                <div className="between">
                  {it.room}
                  <ArrowUpRight size={19} />
                </div>
              </button>
            ))}
          </div>
        </section>
        <section id="how" className="how">
          <div className="bound">
            <div className="kicker">
              <House size={17} /> How it works
            </div>
            <h2>From a first idea to a finished room</h2>
            <div className="steps">
              {steps.map(([Icon, name, body], i) => (
                <article key={name}>
                  <div className="between">
                    <Icon size={27} />0{i + 1}
                  </div>
                  <h3>{name}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
            <div className="hf-comparison-links">
              <button className="btn" onClick={() => open('demo')}>
                Explore a sample project <ArrowRight size={18} />
              </button>
              <a className="link" href="/compare-plans">
                Compare two example plans <ArrowRight size={18} />
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer className="bound between">
        <Brand />
        <small>
          Concept imagery and illustrative PKR estimates. Confirm prices and availability with the
          provider.
        </small>
      </footer>
      {gallery >= 0 && (
        <Modal title={ideas[gallery].name} close={() => setGallery(-1)}>
          <RoomArt className="inspo" room={ideas[gallery].room} />
          <div className="between mt-4">
            <b>
              {ideas[gallery].room} · {ideas[gallery].style}
            </b>
            <Swatches palette={[...ideas[gallery].palette]} />
          </div>
          <p>{ideas[gallery].desc}</p>
          <p>Sample budget · {pkr(ideas[gallery].budget)}</p>
          <small>
            Illustrative design inspiration. Your own plan will use the measurements and preferences you
            enter.
          </small>
          <div className="between mt-5">
            <button
              className="btn"
              onClick={() => {
                sessionStorage.setItem(
                  'idea',
                  JSON.stringify({ type: ideas[gallery].room, style: ideas[gallery].style })
                )
                open('signup', true)
              }}
            >
              Plan a similar room
            </button>
            <button className="link" onClick={() => setGallery((gallery + 1) % ideas.length)}>
              Next <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
      {mode && (
        <Modal
          title={
            mode === 'demo' ? 'Choose a demo profile' : signup ? 'Start your project' : 'Welcome back'
          }
          close={() => setMode('')}
        >
          {mode === 'demo' ? (
            <>
              <p>
                Pick a customer to open a room plan without an account. Switch to a worker or admin to
                follow a quote. Demo profiles share this browser’s workspace; use fictional details only.
              </p>
              <div className="stack tight">
                {demoPeople.map(([name, role], i) => {
                  const Icon = i === 4 ? ShieldCheck : i < 2 ? UserRound : HardHat
                  return (
                    <button
                      className="who"
                      disabled={busy}
                      onClick={() =>
                        login({
                          type: 'demo',
                          actor: 'ae84b4ab-c6a3-415e-8811-' + String(i + 1).padStart(12, '0'),
                        })
                      }
                      key={name}
                    >
                      <Icon />
                      <span>
                        {name}
                        <small>{role}</small>
                      </span>
                      <ChevronRight />
                    </button>
                  )
                })}
              </div>
              {hosted ? (
                <button className="link mt-5" onClick={() => open('signin')}>
                  Sign in with email
                </button>
              ) : (
                <small className="mt-4">Local demo · Email accounts require Supabase.</small>
              )}
            </>
          ) : (
            <form
              className="stack mt-5"
              onSubmit={(e) => {
                const raw = dataOf(e.currentTarget)
                void handleSubmit((v) => login({ ...raw, ...v, type: mode }))(e)
              }}
            >
              {signup && (
                <>
                  <Field label="Your name" name="name" required />
                  <Field label="Account" name="application" options={['customer', 'worker']} />
                </>
              )}
              <label>
                Email
                <input type="email" {...register('email')} required />
              </label>
              <label>
                Password
                <input
                  type="password"
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  {...register('password')}
                  required
                />
              </label>
              {(errors.email || errors.password) && (
                <div role="alert">{errors.email?.message || errors.password?.message}</div>
              )}
              <button className="btn" disabled={busy}>
                {signup ? 'Create account' : 'Sign in'}
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="link"
                onClick={() => open(signup ? 'signin' : 'signup', !signup)}
              >
                {signup ? 'Already registered? Sign in' : 'Create an account'}
              </button>
              <button type="button" className="btn ghost" onClick={() => open('demo', start)}>
                Try the demo without an account
              </button>
            </form>
          )}
          {msg && <p role="alert">{msg}</p>}
        </Modal>
      )}
    </>
  )
}
