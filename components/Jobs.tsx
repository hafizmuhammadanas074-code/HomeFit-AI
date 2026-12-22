'use client'
import { useState } from 'react'
import { ChevronDown, Plus } from 'lucide-react'
import { Job, Status, dateText, get, getPlan, pkr } from '@/lib/types'
import { Empty, Field } from './ui'
import { Form, Photos, Upload, useSpace } from './context'
export function RequestForm() {
  const {
      v: { db },
      room,
      run,
      go,
    } = useSpace(),
    r = room!,
    project = get(db.projects, r.project),
    plan = getPlan(db, r)
  const [mode, change] = useState(
    () => sessionStorage.getItem('quoteMode') || (plan?.items.length ? 'Plan' : 'Service')
  )
  const photo = db.media.filter((m) => m.kind === 'Room' && m.room === r.id).at(-1)
  const items =
    mode === 'Plan'
      ? plan?.items || []
      : db.picks
          .filter((i) => i.room === r.id && i.kind === mode)
          .map((i) => ({ ...get(db.products, i.product), qty: i.qty }))
  return (
    <Form
      className="panel stack"
      onSave={async (d) => {
        if (
          await run(
            {
              type: 'request',
              room: r.id,
              mode,
              notes: d.notes,
              service: d.service,
              when: d.when,
              budget: +d.budget,
              share: d.share ? photo?.id : undefined,
            },
            'Request sent to admin'
          )
        ) {
          sessionStorage.removeItem('quoteMode')
          go('jobs')
        }
      }}
    >
      <h3>
        {project.name} · {r.type}
      </h3>
      <div className="split">
        <label>
          Include
          <select value={mode} onChange={(e) => change(e.target.value)}>
            <option value="Service">Service only</option>
            <option value="Plan">Selected plan</option>
            <option>List</option>
            <option>Cart</option>
          </select>
        </label>
        <label>
          Provider
          <select name="service">
            {db.services.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name} · {pkr(s.rate)} / day
              </option>
            ))}
          </select>
        </label>
        <Field
          name="budget"
          label="Quote budget (PKR)"
          required
          type="number"
          min={1}
          def={r.budget || project.budget}
        />
        <Field name="when" label="Preferred timing" def={project.timeline} required />
      </div>
      {items.map((i, n) => (
        <div key={n} className="between">
          {i.qty} × {i.name}
          <b>{pkr(i.price * i.qty)}</b>
        </div>
      ))}
      {mode !== 'Service' && !items.length && (
        <p className="warn">This collection is empty. Choose another or request a service only.</p>
      )}
      <Field
        name="notes"
        type="textarea"
        label="Requirements for your provider"
        placeholder="Describe the requested work. Omit private contact or payment details."
      />
      {photo && (
        <label className="row">
          <input type="checkbox" name="share" />
          Share my latest room photo with the assigned provider
        </label>
      )}
      <small>
        Admin and the assigned provider see the project name, city, room type, dimensions, style, scope,
        selected needs and this request. Your private design conversation stays separate.
      </small>
      <button disabled={mode !== 'Service' && !items.length} className="btn">
        Submit request
      </button>
    </Form>
  )
}
export function Jobs() {
  const {
      v: { db, me },
      go,
    } = useSpace(),
    [filter, change] = useState('All')
  const jobs = db.jobs
    .slice()
    .sort((a, b) => b.at.localeCompare(a.at))
    .filter((j) => filter === 'All' || j.status === filter)
  return (
    <section className="stack">
      <div className="between">
        <select
          aria-label="Filter jobs"
          style={{ width: 'auto' }}
          value={filter}
          onChange={(e) => change(e.target.value)}
        >
          {['All', ...new Set(db.jobs.map((j) => j.status))].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {me.role === 'customer' && (
          <button
            className="btn"
            onClick={() => {
              sessionStorage.setItem('quoteMode', 'Service')
              go('request')
            }}
          >
            <Plus size={16} /> Request a service
          </button>
        )}
      </div>
      {jobs.length === 0 && (
        <Empty>
          No matching jobs. {me.role === 'worker' ? 'Approved assignments will appear here.' : ''}
        </Empty>
      )}
      {jobs.map((j) => (
        <Ticket key={j.id} j={j} />
      ))}
    </section>
  )
}
function Ticket({ j }: { j: Job }) {
  const {
      v: { me, db },
      run,
      busy,
    } = useSpace(),
    admin = me.role === 'admin',
    customer = me.role === 'customer',
    worker = me.role === 'worker'
  const people = db.profiles.filter((p) => p.role === 'worker' && p.approval === 'Approved' && p.active)
  const quote = db.quotes
    .filter((q) => q.job === j.id && q.worker === j.worker)
    .sort((a, b) => b.at.localeCompare(a.at))[0]
  const paid = db.payments.filter((p) => p.job === j.id).sort((a, b) => b.at.localeCompare(a.at))[0]
  const closed = ['Cancelled', 'Completed'].includes(j.status)
  const change = (status: Status, body = '') =>
    run({ type: 'status', job: j.id, status, body }, 'Booking updated')
  return (
    <article className="panel stack">
      <div className="between">
        <h3>{j.service}</h3>
        <span className="pill">{j.status}</span>
      </div>
      <div>
        <b>{j.context}</b>
        <small>
          Budget {pkr(j.budget)} · {j.when} · Requested {dateText(j.at)}
        </small>
        <p>{j.notes}</p>
      </div>
      {!!j.items.length && (
        <details>
          <summary>
            Requested items ({j.items.length}) <ChevronDown size={17} />
          </summary>
          {j.items.map((i, n) => (
            <div className="between line" key={n}>
              {i.qty} × {i.name}
              <b>{pkr(i.price * i.qty)}</b>
            </div>
          ))}
        </details>
      )}
      <Photos record={j.id} />
      {admin && ['Requested', 'Assigned', 'Reviewed', 'Quoted'].includes(j.status) && (
        <Form
          className="row"
          onSave={(d) => run({ type: 'assign', job: j.id, worker: d.worker }, 'Provider assigned')}
        >
          <label>
            Approved provider
            <select required name="worker" defaultValue="">
              <option disabled value="">
                Choose a worker
              </option>
              {people
                .filter((p) => p.id !== j.worker)
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name} · {p.city} · {p.skills}
                  </option>
                ))}
            </select>
          </label>
          <button className="btn small">{j.worker ? 'Reassign' : 'Assign'}</button>
        </Form>
      )}
      {worker && j.status === 'Assigned' && (
        <div className="row">
          <button className="btn" onClick={() => change('Reviewed')}>
            Accept assignment
          </button>
          <button className="btn ghost" onClick={() => change('Requested')}>
            Decline
          </button>
        </div>
      )}
      {worker && j.status === 'Reviewed' && (
        <Form
          onSave={(d) =>
            run(
              {
                type: 'quote',
                job: j.id,
                scope: d.scope,
                materials: +d.materials,
                labour: +d.labour,
                days: +d.days,
              },
              'Quotation sent'
            )
          }
        >
          <Field label="Scope of work" name="scope" required type="textarea" />
          <div className="three">
            <Field label="Materials (PKR)" name="materials" required type="number" min={0} />
            <Field label="Labour (PKR)" name="labour" required type="number" min={0} />
            <Field label="Days" name="days" required type="number" min={1} max={365} />
          </div>
          <button className="btn">Submit quotation</button>
        </Form>
      )}
      {quote && (
        <div className="notice stack tight">
          <div className="between">
            <b>Quotation · {quote.days} days</b>
            <strong>{pkr(quote.materials + quote.labour)}</strong>
          </div>
          <p>{quote.scope}</p>
          <small>
            Materials {pkr(quote.materials)} · Labour {pkr(quote.labour)}
          </small>
          {customer && j.status === 'Quoted' && (
            <button disabled={busy} className="btn" onClick={() => change('Accepted')}>
              Accept quote
            </button>
          )}
        </div>
      )}
      {worker && j.status === 'Accepted' && (
        <Form className="row" onSave={(d) => change('Scheduled', d.when)}>
          <Field label="Schedule date" name="when" required type="date" />
          <button className="btn small">Schedule work</button>
        </Form>
      )}
      {worker && j.status === 'Scheduled' && (
        <button className="btn" onClick={() => change('In progress')}>
          Start work
        </button>
      )}
      {worker && ['In progress', 'Completed'].includes(j.status) && (
        <Upload record={j.id} kind="Progress" />
      )}
      {worker && j.status === 'In progress' && (
        <button className="btn" onClick={() => change('Completed')}>
          Mark completed
        </button>
      )}
      {paid && (
        <div>
          <b>Demo payment · {paid.status}</b>
          <small>
            {paid.method} · {pkr(paid.amount)} · No funds transferred
          </small>
          {customer && paid.status === 'Submitted' && <Upload kind="Receipt" record={j.id} />}
        </div>
      )}
      {customer &&
        ['Accepted', 'Scheduled', 'In progress', 'Completed'].includes(j.status) &&
        (!paid || paid.status === 'Rejected') && (
          <details>
            <summary>
              Demo payment
              <ChevronDown size={16} />
            </summary>
            <p>
              Simulation only. For bank transfer, select the option and submit for manual review. Use a
              fictional receipt only. No real account or funds are involved.
            </p>
            <Form
              onSave={(d) => run({ type: 'pay', job: j.id, method: d.method }, 'Demo payment submitted')}
            >
              <Field name="method" label="Method" options={['Cash on delivery', 'Bank transfer']} />
              <button className="btn">Submit demo payment</button>
            </Form>
          </details>
        )}
      <details open>
        <summary>
          Status history <ChevronDown size={16} />
        </summary>
        {db.updates
          .filter((u) => u.job === j.id)
          .sort((a, b) => a.at.localeCompare(b.at))
          .map((u) => (
            <div key={u.id} className="line">
              <small>
                {u.by} · {dateText(u.at)} · {u.status}
              </small>
              {u.body}
            </div>
          ))}
      </details>
      {!closed && (
        <Form
          className="row"
          onSave={async (d, f) => {
            if (await run({ type: 'update', job: j.id, body: d.body }, 'Update posted')) f.reset()
          }}
        >
          <input
            aria-label="Progress note"
            name="body"
            placeholder="Add an update for everyone on this job"
            required
            maxLength={1000}
          />
          <button className="btn small ghost">Post update</button>
        </Form>
      )}
      {!worker && !closed && j.status !== 'In progress' && (
        <button
          className="link warn"
          onClick={() => {
            if (confirm('Cancel this request?')) void change('Cancelled')
          }}
        >
          Cancel request
        </button>
      )}
    </article>
  )
}
