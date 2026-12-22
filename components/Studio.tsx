'use client'
import { useState } from 'react'
import {
  ArrowRight,
  Check,
  Sparkles,
  Send,
  ShoppingBag,
  ArrowDownRight,
  ChevronDown,
  Camera,
} from 'lucide-react'
import {
  allowance,
  dateText,
  get,
  getPlan,
  needs,
  pkr,
  Plan,
  remaining,
  roomTypes,
  styles,
  tiers,
} from '@/lib/types'
import { Field, ProductArt, Swatches } from './ui'
import { Form, Photos, Upload, useSpace } from './context'
import { RoomRedesign } from './RoomRedesign'
import { DesignAdvice } from './DesignAdvice'
export function RoomEditor({ add }: { add: boolean }) {
  const {
    room,
    v: { db, me },
    go,
    run,
  } = useSpace()
  const [idea] = useState<{ style?: string; type?: string }>(() => {
    try {
      return JSON.parse(sessionStorage.getItem('idea') || '{}')
    } catch {
      return {}
    }
  })
  const [unit, setUnit] = useState('m')
  const project = add && room ? get(db.projects, room.project) : null
  return (
    <Form
      className="stack"
      onSave={async (d, form) => {
        const projectData = project?.id || {
          name: String(d.name || '').trim() || d.type + ' project',
          city: String(d.city || '').trim() || me.city || 'Not specified',
          budget: +d.total,
          property: d.property,
          scope: d.scope,
          timeline: d.timeline,
          urgency: d.urgency,
        }
        const key = await run(
          {
            type: add ? 'room' : 'create',
            project: projectData,
            data: {
              ...d,
              length: +d.length,
              width: +d.width,
              height: d.height ? +d.height : null,
              budget: d.budget ? +d.budget : null,
              needs: new FormData(form).getAll('needs'),
            },
          },
          'Room saved'
        )
        if (key) {
          sessionStorage.removeItem('idea')
          go('studio', key)
        }
      }}
    >
      {project ? (
        <div className="notice">
          {project.name} · {pkr(remaining(db, project))} unallocated
        </div>
      ) : (
        <section className="panel stack">
          <h3>Set your budget</h3>
          <Field
            label="Total budget (PKR)"
            type="number"
            min={1}
            max={100000000}
            name="total"
            required
          />
          <details>
            <summary>More project details</summary>
            <div className="split">
              <Field label="Project name" name="name" placeholder="e.g. My Lahore apartment" />
              <Field
                label="Property type"
                name="property"
                options={['Apartment', 'House', 'Portion', 'Studio', 'Other']}
              />
              <Field label="City or area" name="city" def={me.city} />
              <Field
                label="Scope"
                name="scope"
                options={[
                  'Furnishing',
                  'Decoration',
                  'Partial renovation',
                  'Full room renovation',
                  'Multiple rooms',
                ]}
              />
              <Field
                label="Target timeline"
                name="timeline"
                options={['Flexible', 'Within two weeks', 'Next month', '1–3 months', '3–6 months']}
              />
              <Field label="Urgency" name="urgency" options={['Flexible', 'Standard', 'Urgent']} />
            </div>
          </details>
        </section>
      )}
      <section className="panel stack">
        <h3>Room details</h3>
        <Field label="Room type" name="type" options={roomTypes} def={idea.type} />
        <div className="measure">
          <label>
            Unit
            <select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option>m</option>
              <option>ft</option>
            </select>
          </label>
          {['Length', 'Width', 'Height'].map((k) => (
            <Field
              key={k}
              name={k.toLowerCase()}
              label={k + ' (' + unit + ')'}
              type="number"
              step="any"
              min={unit === 'm' ? 0.5 : 1.641}
              max={unit === 'm' ? 40 : 131.23}
              required={k !== 'Height'}
            />
          ))}
        </div>
        <details>
          <summary>More room options</summary>
          <Field
            label="Room allocation (PKR)"
            name="budget"
            min={1}
            type="number"
            placeholder="Use remaining project budget"
            max={100000000}
          />
          <div className="split">
            <Field
              label="Condition & existing features"
              name="condition"
              placeholder="Worn paint, large window"
            />
            <Field label="Intended use" name="use" placeholder="Work, study or gathering" />
            <Field label="Preferred style" name="style" options={styles} def={idea.style} />
            <Field label="Colours" name="colours" placeholder="Sage green, soft cream" />
            <Field
              name="materials"
              label="Materials & finishes"
              placeholder="Oak, linen and matte brass"
            />
            <Field name="keep" label="Items to keep" placeholder="Existing desk" />
            <Field name="remove" label="Items to remove or exclude" placeholder="TV unit" />
          </div>
          <div>
            <b>Household needs</b>
            <div className="row mt-3">
              {needs.map((n) => (
                <label className="choice" key={n}>
                  <input type="checkbox" name="needs" value={n} />
                  {n}
                </label>
              ))}
            </div>
          </div>
        </details>
        <Field
          type="textarea"
          name="brief"
          label="Describe your ideal room"
          placeholder="I want a brighter space with wooden finishes and more storage. Tell us what to add or replace."
        />
        <div className="between">
          <small>Use actual measurements. You can add a photo after saving.</small>
          <button className="btn">
            Save room & open studio <ArrowRight size={17} />
          </button>
        </div>
      </section>
    </Form>
  )
}
export function Studio() {
  const { room, v, run, busy, go } = useSpace(),
    r = room!,
    db = v.db,
    project = get(db.projects, r.project)
  const active = getPlan(db, r)
  const plans = db.proposals.filter((p) => p.room === r.id).sort((a, b) => b.at.localeCompare(a.at))
  const [draft, setDraft] = useState('')
  const cap = allowance(db, project, r)
  const photos = db.media.filter((m) => m.room === r.id)
  return (
    <div className="stack hf-studio">
      <article className="panel stack tight">
        <div className="between">
          <h2>{r.type}</h2>
          <span className="pill">{v.groq ? 'Groq-assisted planner' : 'Rules-based planner'}</span>
        </div>
        <b>
          {r.length} × {r.width}
          {r.height ? ' × ' + r.height : ''} {r.unit} · {r.style} · {project.scope}
        </b>
        {(r.brief || r.use) && <p>{r.brief || r.use}</p>}
        <ul role="list" className="hf-studio-engines" aria-label="What powers this studio">
          <li>
            <strong>Plan:</strong>{' '}
            {v.groq
              ? 'Groq suggestions with checked estimates'
              : 'Built-in rules, no language model calls'}
          </li>
          <li>
            <strong>Furniture:</strong>{' '}
            {v.ml ? 'Trained ranking model with room-fit checks' : 'Room-fit and matching rules'}
          </li>
          <li>
            <strong>Photos:</strong>{' '}
            {v.vision
              ? 'Optional ' + (v.visionProvider === 'gemini' ? 'Gemini' : 'Groq') + ' analysis'
              : 'Try the public Gemini sample'}
          </li>
        </ul>
        <div className="row">
          {[...r.needs, r.colours, r.materials].filter(Boolean).map((n, i) => (
            <span className="pill neutral" key={i}>
              {n}
            </span>
          ))}
        </div>
        <details>
          <summary>
            Room brief & budget
            <ChevronDown size={17} />
          </summary>
          <p>
            {[r.condition, r.use, r.keep && 'Keep ' + r.keep, r.remove && 'Exclude ' + r.remove]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <Form
            onSave={(d) =>
              run(
                {
                  type: 'budget',
                  room: r.id,
                  projectBudget: +d.total,
                  budget: d.budget ? +d.budget : null,
                },
                'Budget saved. Generate new options to reprice.'
              )
            }
          >
            <div className="split">
              <Field
                label="Project budget (PKR)"
                name="total"
                type="number"
                min={1}
                def={project.budget}
                required
              />
              <Field label="Room allocation (PKR)" type="number" name="budget" min={1} def={r.budget} />
            </div>
            <small>
              Available for this room · {pkr(cap)}. Other rooms reserve their selected cost or
              allocation.
            </small>
            <button className="btn small ghost">Update budget</button>
          </Form>
        </details>
        <details>
          <summary>
            <span className="row">
              <Camera size={17} /> Original photos ({photos.length})
            </span>
            <ChevronDown size={17} />
          </summary>
          <Photos record={r.id} />
          <Upload record={r.id} kind="Room" />
          <p>
            {r.analysis ||
              (!v.vision
                ? 'Include windows, doors and fixed features in your room brief.'
                : 'You can choose a photo to add observations about the room.')}
          </p>
        </details>
        {v.redesignProvider && (
          <RoomRedesign
            actor={v.me.id}
            room={r.id}
            provider={v.redesignProvider}
            photos={photos.filter((m) => m.kind === 'Room' && m.owner === v.me.id)}
          />
        )}
        <div className="between mt-2 hf-generate">
          <small>
            {v.groq
              ? 'Generation sends design details to Groq.'
              : 'Compare a budget-friendly, balanced and premium plan. No photo is required.'}
          </small>
          <button
            className="btn"
            disabled={busy}
            onClick={() => run({ type: 'generate', room: r.id }, 'Three designs saved')}
          >
            <Sparkles size={18} />
            {active ? 'Generate new options' : 'Generate three designs'}
          </button>
        </div>
      </article>
      {v.visionProvider === 'gemini' && (
        <DesignAdvice key={r.id} room={r.id} onUseRevision={active ? setDraft : undefined} />
      )}
      {active && (
        <>
          <div className="between">
            <h2>Compare your plans</h2>
            <label className="versions">
              Saved versions
              <select
                aria-label="Saved versions"
                value={active.id}
                onChange={(e) =>
                  run({ type: 'select', room: r.id, plan: e.target.value }, 'Version opened')
                }
              >
                {plans.map((p, i) => (
                  <option key={p.id} value={p.id}>
                    {p.tier} · {p.parent ? 'Revision' : 'Original'} {plans.length - i} ·{' '}
                    {pkr(p.cost.total)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="planGrid">
            {tiers.map((t) => {
              const plan = t === active.tier ? active : plans.find((p) => p.tier === t)!
              return (
                <button
                  key={t}
                  className={'panel ' + (plan === active ? 'selected' : '')}
                  aria-pressed={plan === active}
                  disabled={busy}
                  onClick={() => run({ type: 'select', room: r.id, plan: plan.id }, 'Selected ' + t)}
                >
                  <div className="between">
                    <b>{t}</b>
                    {plan === active && <Check size={17} />}
                  </div>
                  <Swatches palette={plan.palette} />
                  <strong>{pkr(plan.cost.total)}</strong>
                  <small className={plan.cost.total > cap ? 'warn' : ''}>
                    {pkr(Math.abs(cap - plan.cost.total))}{' '}
                    {plan.cost.total > cap ? 'over budget' : 'left'}
                  </small>
                </button>
              )
            })}
          </div>
          <section className="panel stack" key={active.id}>
            <div className="between">
              <div>
                <div className="kicker">
                  {active.tier} · {active.source}
                </div>
                <h2 className="mt-3">
                  {active.brief.style} {r.type.toLowerCase()}
                </h2>
              </div>
              <button className="link" onClick={() => go('request')}>
                Request a quote <ArrowRight size={17} />
              </button>
            </div>
            {active.change && (
              <div className="notice">
                <b>What changed</b>
                <p>{active.change}</p>
                {active.parent && (
                  <button
                    className="link"
                    onClick={() => run({ type: 'select', room: r.id, plan: active.parent })}
                  >
                    Reopen previous version
                  </button>
                )}
              </div>
            )}
            <div className="split">
              <div>
                <h3>Concept</h3>
                <p>{active.summary}</p>
                <p>{active.layout}</p>
              </div>
              <div>
                <h3>Why it fits</h3>
                {active.reasons.map((x, i) => (
                  <p key={i}>{x}</p>
                ))}
              </div>
            </div>
            <div className="palette">
              {active.palette.map((hex, i) => (
                <div key={i}>
                  <div style={{ backgroundColor: hex }} />
                  {hex}
                </div>
              ))}
            </div>
            <small>{active.assumptions[0]}</small>
            <div className="assistant">
              <h3>
                <Sparkles size={20} /> Refine this plan
              </h3>
              <p>
                Try changing light, storage, finishes, style, exclusions or cost.{' '}
                {v.groq
                  ? 'Groq can interpret more requests.'
                  : 'In rules mode, other changes may leave the design unchanged.'}
              </p>
              <div className="row">
                {[
                  'Make it brighter',
                  'Add storage',
                  'Use wooden finishes',
                  'Reduce cost by 15%',
                  'More minimalist',
                  'Remove the TV unit',
                ].map((s) => (
                  <button key={s} className="choice" onClick={() => setDraft(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <form
                className="row mt-4"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (
                    await run(
                      { type: 'revise', room: r.id, plan: active.id, change: draft },
                      'Revision saved'
                    )
                  )
                    setDraft('')
                }}
              >
                <input
                  aria-label="Design change"
                  value={draft}
                  minLength={2}
                  required
                  maxLength={1000}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Make it brighter and reduce the cost by 15%"
                />
                <button className="btn" disabled={busy}>
                  Revise <Send size={16} />
                </button>
              </form>
              <details>
                <summary>
                  Conversation history
                  <ChevronDown size={16} />
                </summary>
                {db.messages
                  .filter((m) => m.room === r.id)
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .map((m) => (
                    <div key={m.id} className="line">
                      <b>{m.question}</b>
                      <p>{m.answer}</p>
                      <button
                        className="link"
                        onClick={() => run({ type: 'select', room: r.id, plan: m.plan })}
                      >
                        Open design · {dateText(m.at)}
                      </button>
                    </div>
                  ))}
              </details>
            </div>
          </section>
          <PlanDetails plan={active} cap={cap} />
        </>
      )}
    </div>
  )
}
function PlanDetails({ plan: p, cap }: { plan: Plan; cap: number }) {
  const {
      v: { db },
      room,
      run,
      go,
      busy,
    } = useSpace(),
    r = room!,
    project = get(db.projects, r.project),
    left = remaining(db, project)
  const target = Math.min(cap, p.brief.target)
  return (
    <>
      <div className="budgetGrid">
        <section className="panel">
          <div className="between mb-4">
            <h3>Furniture & finishes</h3>
            <button className="link" onClick={() => go('shop')}>
              Browse <ArrowRight size={16} />
            </button>
          </div>
          {p.items.length === 0 && (
            <p>Reuse existing pieces in this phase. Raise your allocation or browse individual items.</p>
          )}
          {p.items.map((i) => (
            <div className="line item" key={i.product}>
              <ProductArt p={get(db.products, i.product)} />
              <div>
                <b>{i.name}</b>
                <small>
                  {i.qty} × {pkr(i.price)} / {i.unit} · {i.material}
                </small>
                <small>{i.reason}</small>
              </div>
              <b>{pkr(i.qty * i.price)}</b>
            </div>
          ))}
          {!!p.items.length && (
            <button
              className="btn ghost mt-4"
              onClick={async () => {
                if (await run({ type: 'listPlan', room: r.id }, 'List updated')) go('shopping')
              }}
            >
              <ShoppingBag size={17} /> Add plan to list
            </button>
          )}
        </section>
        <section className="panel">
          <h3>Cost estimate</h3>
          {Object.entries(p.cost).map(([k, n]) => (
            <div className="line between" key={k}>
              <span className="capitalize">{k === 'service' ? 'Service fee' : k}</span>
              <b>{pkr(n)}</b>
            </div>
          ))}
          <progress max={Math.max(1, cap)} value={p.cost.total} />
          <p className={p.cost.total > cap ? 'warn' : ''}>
            {pkr(Math.abs(cap - p.cost.total))}{' '}
            {p.cost.total > cap ? 'over room budget' : 'left for this room'}
          </p>
          <small>
            Plan target · {pkr(target)}
            <br />
            Project {left < 0 ? 'overrun' : 'remaining'} · {pkr(Math.abs(left))}
          </small>
          {p.cost.total > target && (
            <button
              className="btn mt-4"
              disabled={busy}
              onClick={() =>
                run(
                  {
                    type: 'revise',
                    plan: p.id,
                    room: r.id,
                    change: 'Reduce cost to fit my current target',
                  },
                  'Alternative saved'
                )
              }
            >
              <ArrowDownRight size={16} /> Optimise cost
            </button>
          )}
        </section>
      </div>
      <section className="panel">
        <h3>Trade-offs & assumptions</h3>
        <ul>
          {[...p.tradeoffs, ...p.assumptions.slice(1)].map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </section>
      <section className="panel">
        <div className="between">
          <h3>Renovation stages</h3>
          <span className="pill">About {p.tasks.reduce((n, t) => n + t.days, 0)} days</span>
        </div>
        <p>
          Check off each stage in order. Your checklist is separate from the provider’s booking status.
        </p>
        {p.tasks.map((t, i) => {
          const row = db.tasks.find((x) => x.plan === p.id && x.index === i)!
          return (
            <label key={row.id} className="line stage">
              <input
                type="checkbox"
                checked={row.done}
                onChange={() => run({ type: 'task', task: row.id })}
              />
              <span>
                <b>
                  {i + 1}. {t.title}
                </b>{' '}
                · {t.days}d · {t.service}
                <small>
                  {t.detail} {t.after ? 'After ' + t.after + '.' : ''}
                </small>
                <small>
                  {t.materials} · Labour {pkr(t.labour)}
                </small>
              </span>
            </label>
          )
        })}
      </section>
    </>
  )
}
