'use client'
import { useState } from 'react'
import { Plus, ChevronDown } from 'lucide-react'
import { get, pkr, Product, roomTypes, styles } from '@/lib/types'
import { Empty, Field, ProductArt } from './ui'
import { Form, Photos, useSpace } from './context'
import { Stats } from './Desk'
import { Jobs } from './Jobs'
export function Admin({ page }: { page: string }) {
  const {
    v: { db: s },
    run,
  } = useSpace()
  const [editing, set] = useState('')
  if (page === 'customers' || page === 'workers') {
    const members = s.profiles
      .filter((p) => p.role === (page === 'workers' ? 'worker' : 'customer'))
      .sort((a, b) => a.name.localeCompare(b.name))
    return (
      <div className="stack">
        {!members.length && <Empty>No {page} yet.</Empty>}
        {members.map((p) => (
          <section className="panel stack tight" key={p.id}>
            <div className="between">
              <h3>{p.name}</h3>
              <span className="pill">{p.active ? p.approval : 'Suspended'}</span>
            </div>
            <small>{[p.city, p.email, p.contact].filter(Boolean).join(' · ')}</small>
            {p.role === 'worker' ? (
              <>
                <b>{p.skills || 'No skills listed'}</b>
                <div>{[p.experience, p.rate, p.availability].filter(Boolean).join(' · ')}</div>
                <div className="row">
                  {p.approval !== 'Approved' && (
                    <button
                      className="btn small"
                      onClick={() => run({ type: 'member', member: p.id, approval: 'Approved' })}
                    >
                      Approve
                    </button>
                  )}
                  {p.approval !== 'Rejected' && (
                    <button
                      className="btn small ghost"
                      onClick={() => run({ type: 'member', member: p.id, approval: 'Rejected' })}
                    >
                      Reject
                    </button>
                  )}
                </div>
              </>
            ) : (
              <b>{s.projects.filter((x) => x.owner === p.id).length} projects</b>
            )}
            <div className="row">
              <button className="link" onClick={() => run({ type: 'member', member: p.id })}>
                {p.active ? 'Suspend' : 'Reactivate'}
              </button>
              {!s.projects.some((x) => x.owner === p.id) &&
                !s.jobs.some((j) => j.owner === p.id || j.worker === p.id) && (
                  <button
                    className="link"
                    onClick={() =>
                      run({
                        type: 'member',
                        member: p.id,
                        role: p.role === 'worker' ? 'customer' : 'worker',
                      })
                    }
                  >
                    Change to {p.role === 'worker' ? 'customer' : 'worker'}
                  </button>
                )}
            </div>
          </section>
        ))}
      </div>
    )
  }
  if (page === 'services')
    return (
      <section className="panel">
        <p>Daily rates inform new estimates. Existing proposals keep their original amounts.</p>
        {[...s.services, { id: '', name: '', rate: 0 }].map((x) => (
          <Form
            key={x.id}
            className="line row"
            onSave={async (d, f) => {
              if ((await run({ type: 'service', id: x.id, name: d.name, rate: +d.rate })) && !x.id)
                f.reset()
            }}
          >
            <Field name="name" label={x.id ? 'Service' : 'New category'} def={x.name} required />
            <Field
              name="rate"
              label="Daily rate (PKR)"
              def={x.rate || null}
              type="number"
              min={1}
              required
            />
            <button className="btn small ghost">{x.id ? 'Save rate' : 'Add service'}</button>
          </Form>
        ))}
      </section>
    )
  if (page === 'products')
    return (
      <section className="panel">
        <div className="between">
          <p>{s.products.length} sample products · category and vendor fields are editable.</p>
          <button className="btn small" onClick={() => set('new')}>
            <Plus size={16} />
            Add product
          </button>
        </div>
        {editing && (
          <ProductEditor
            key={editing}
            product={s.products.find((p) => p.id === editing)}
            close={() => set('')}
          />
        )}
        {!editing &&
          s.products.map((p) => (
            <div className="line item" key={p.id}>
              <ProductArt p={p} />
              <div>
                <b>{p.name}</b>
                <small>
                  {p.category} · {p.vendor} · {pkr(p.price)} · {p.stock ? 'Available' : 'Unavailable'}
                </small>
              </div>
              <button
                className="link"
                onClick={() => {
                  set(p.id)
                  window.scrollTo(0, 0)
                }}
              >
                Edit
              </button>
            </div>
          ))}
      </section>
    )
  if (page === 'projects')
    return (
      <section className="panel">
        {!s.projects.length && <Empty>No projects yet.</Empty>}
        {s.projects.map((p) => (
          <div key={p.id} className="line">
            <h3>{p.name}</h3>
            <small>
              {get(s.profiles, p.owner).name} · {p.city} · {p.scope} · {pkr(p.budget)}
            </small>
            {s.rooms
              .filter((r) => r.project === p.id)
              .map((r) => {
                const tasks = s.tasks.filter((t) => t.plan === r.selected)
                return (
                  <div className="between line" key={r.id}>
                    {r.type}
                    <span>
                      {tasks.filter((t) => t.done).length} / {tasks.length} stages complete
                    </span>
                  </div>
                )
              })}
          </div>
        ))}
      </section>
    )
  if (page === 'payments')
    return (
      <section className="panel">
        {!s.payments.length && <Empty>No demo payments.</Empty>}
        {s.payments.map((p) => (
          <div key={p.id} className="line stack tight">
            <b>Demo payment · {p.status}</b>
            <div>
              {get(s.jobs, p.job).context} · {p.method} · {pkr(p.amount)}
            </div>
            <Photos record={p.job} />
            {p.status === 'Submitted' && (
              <div className="row">
                {['Confirmed', 'Rejected'].map((status) => (
                  <button
                    key={status}
                    className="btn small ghost"
                    onClick={() => run({ type: 'confirm', payment: p.id, status })}
                  >
                    {status === 'Confirmed' ? 'Confirm demo' : 'Reject'}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>
    )
  return (
    <div className="stack">
      <Stats
        data={[
          ['Customers', s.profiles.filter((p) => p.role === 'customer').length],
          ['Workers', s.profiles.filter((p) => p.role === 'worker').length],
          ['Projects', s.projects.length],
          ['Pending requests', s.jobs.filter((j) => j.status === 'Requested').length],
          ['Quotations', s.quotes.length],
          ['Completed jobs', s.jobs.filter((j) => j.status === 'Completed').length],
          ['Open tickets', s.tickets.filter((t) => !t.reply).length],
          [
            'Demo confirmations',
            pkr(s.payments.filter((p) => p.status === 'Confirmed').reduce((a, p) => a + p.amount, 0)),
          ],
        ]}
      />
      <details className="panel">
        <summary>
          Requests by service <ChevronDown size={16} />
        </summary>
        {[...new Set(s.jobs.map((j) => j.service))].map((k) => {
          const n = s.jobs.filter((j) => j.service === k).length
          return (
            <div key={k} className="line">
              {k} · {n}
              <progress value={n} max={s.jobs.length} />
            </div>
          )
        })}
        {!s.jobs.length && <p>No requests submitted.</p>}
      </details>
      <h2>Bookings & quotations</h2>
      <Jobs />
    </div>
  )
}
function ProductEditor({ product: p, close }: { product?: Product; close: () => void }) {
  const { run } = useSpace()
  return (
    <Form
      className="stack"
      onSave={async (d, f) => {
        const form = new FormData(f)
        if (
          await run({
            type: 'product',
            id: p?.id,
            data: {
              ...d,
              price: +d.price,
              w: +d.w,
              d: +d.d,
              styles: form.getAll('styles'),
              rooms: form.getAll('rooms'),
              image: +d.image,
              stock: !!d.stock,
            },
          })
        )
          close()
      }}
    >
      <div className="split">
        {(['name', 'category', 'vendor', 'material', 'colour', 'unit', 'care', 'tags'] as const).map(
          (k) => (
            <Field
              key={k}
              name={k}
              label={k[0].toUpperCase() + k.slice(1)}
              required={k !== 'tags'}
              def={p?.[k]}
            />
          )
        )}
        <Field label="Price (PKR)" name="price" type="number" min={1} required def={p?.price} />
        <Field label="Width (cm)" name="w" type="number" step="any" min={0.1} required def={p?.w} />
        <Field label="Depth (cm)" name="d" type="number" step="any" min={0.1} required def={p?.d} />
        <label>
          Sample image
          <select name="image" defaultValue={p?.image ?? -1}>
            {[
              'No product photo',
              'Linen sofa',
              'Green sofa',
              'Coffee table',
              'Pendant',
              'Bed',
              'Drawer bed',
              'Wardrobe',
              'Shelves',
              'Desk',
              'Office chair',
              'Dining table',
              'Cane chair',
              'Lamp',
              'Rug',
              'Basin',
              'Cabinet',
            ].map((x, i) => (
              <option key={i} value={i - 1}>
                {x}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(['rooms', 'styles'] as const).map((k) => (
        <div key={k}>
          <b>Choose {k}</b>
          <div className="row">
            {(k === 'rooms' ? roomTypes : styles).map((n) => (
              <label key={n} className="choice">
                <input type="checkbox" value={n} defaultChecked={p?.[k].some((x) => x === n)} name={k} />
                {n}
              </label>
            ))}
          </div>
        </div>
      ))}
      <label className="row">
        <input name="stock" type="checkbox" defaultChecked={p?.stock ?? true} />
        Available
      </label>
      <div className="row">
        <button className="btn">Save product</button>
        <button className="link" type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </Form>
  )
}
