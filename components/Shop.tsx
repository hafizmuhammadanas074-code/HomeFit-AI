'use client'
import { useState } from 'react'
import { ArrowRight, Heart, Plus, Minus, ShoppingBag, Trash2, Check } from 'lucide-react'
import { get, pkr, Product } from '@/lib/types'
import { useSpace } from './context'
import { Empty, Modal, ProductArt } from './ui'
function usePicks() {
  const { v, room, run } = useSpace(),
    r = room!
  const picks = v.db.picks.filter((q) => q.room === r.id)
  const qty = (id: string, kind: string) =>
    picks.find((i) => i.product === id && i.kind === kind)?.qty || 0
  const set = (product: string, kind: string, qty: number) =>
    run({ type: 'pick', room: r.id, product, kind, qty }, qty ? kind + ' updated' : 'Item removed')
  return { set, qty, picks }
}
function Details({ p }: { p: Product }) {
  const { v, room } = useSpace()
  const match = get(v.ranking[room!.id], p.id)
  return (
    <article className="stack tight">
      <ProductArt p={p} />
      <b>{p.name}</b>
      <strong>
        {pkr(p.price)} / {p.unit}
      </strong>
      <small>
        {p.category} · {p.w} × {p.d} cm
      </small>
      <div>
        {p.material} · {p.colour}
      </div>
      <small>
        {p.rooms.join(' · ')}
        <br />
        {p.styles.join(' · ')}
      </small>
      <div>{p.care}</div>
      <small>
        Sample seller · {p.vendor} · {p.stock ? 'Available' : 'Unavailable'}
      </small>
      <div className={'notice ' + (match.eligible ? '' : 'warn')}>{match.reason}</div>
    </article>
  )
}
export function Shop() {
  const { v, room, go } = useSpace(),
    db = v.db,
    r = room!,
    { qty, set } = usePicks()
  const [search, find] = useState(''),
    [sort, order] = useState('Recommended'),
    [filter, category] = useState('All categories'),
    [limit, budget] = useState(''),
    [compare, choose] = useState<string[]>([]),
    [modal, show] = useState<string[]>([])
  const items = v.ranking[r.id]
    .map((m) => ({ m, p: get(db.products, m.id) }))
    .filter(
      ({ p, m }) =>
        (filter === 'All categories' ||
          filter === p.category ||
          (filter === 'Suitable only' && m.eligible) ||
          (filter === 'Favourites' && qty(p.id, 'Saved'))) &&
        (!limit || p.price <= +limit) &&
        [p.name, p.material, p.category, p.colour, ...p.styles, p.vendor]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase())
    )
  if (sort !== 'Recommended')
    items.sort((a, b) => (sort === 'Price ↑' ? a.p.price - b.p.price : b.p.price - a.p.price))
  return (
    <div className="stack">
      <div className="between">
        <small>
          {v.ml ? 'Synthetic ML ranking + fit checks' : 'Rules ranking'} · Illustrative photos, prices,
          sellers and stock. Verify dimensions on site.
        </small>
        <button className="link" onClick={() => go('shopping')}>
          Shopping list <ArrowRight size={16} />
        </button>
      </div>
      <div className="filters">
        <input
          aria-label="Search products"
          placeholder="Search by name or finish"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <select value={filter} aria-label="Category" onChange={(e) => category(e.target.value)}>
          {[
            'All categories',
            'Suitable only',
            'Favourites',
            ...new Set(db.products.map((p) => p.category)),
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <input
          aria-label="Maximum price"
          type="number"
          min="0"
          placeholder="Max PKR"
          value={limit}
          onChange={(e) => budget(e.target.value)}
        />
        <select aria-label="Sort" onChange={(e) => order(e.target.value)}>
          {['Recommended', 'Price ↑', 'Price ↓'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="between">
        <b>{items.length} results</b>
        <button className="btn small ghost" disabled={compare.length < 2} onClick={() => show(compare)}>
          Compare ({compare.length}/3)
        </button>
      </div>
      {!items.length && <Empty>No products match these filters.</Empty>}
      <div className="products">
        {items.map(({ m, p }) => (
          <article key={p.id} className="panel stack tight">
            <div className="relative">
              <button className="w-full" aria-label={'View ' + p.name} onClick={() => show([p.id])}>
                <ProductArt p={p} />
              </button>
              <button
                aria-label={'Favourite ' + p.name}
                aria-pressed={!!qty(p.id, 'Saved')}
                className="icon heart"
                onClick={() => set(p.id, 'Saved', qty(p.id, 'Saved') ? 0 : 1)}
              >
                <Heart size={18} fill={qty(p.id, 'Saved') ? 'currentColor' : 'none'} />
              </button>
            </div>
            <button className="text-left" onClick={() => show([p.id])}>
              <b>{p.name}</b>
            </button>
            <div>
              {pkr(p.price)} / {p.unit}
            </div>
            <small className={m.eligible ? '' : 'warn'}>{m.reason}</small>
            <label className="row mt-auto">
              <input
                type="checkbox"
                checked={compare.includes(p.id)}
                disabled={!compare.includes(p.id) && compare.length >= 3}
                onChange={() =>
                  choose(compare.includes(p.id) ? compare.filter((x) => x !== p.id) : [...compare, p.id])
                }
              />
              Compare
            </label>
            <div className="row">
              <button
                className="btn small ghost"
                onClick={() => set(p.id, 'List', qty(p.id, 'List') ? 0 : 1)}
              >
                {qty(p.id, 'List') ? <Check size={16} /> : <Plus size={16} />} List
              </button>
              <button
                className="btn small"
                disabled={!p.stock}
                onClick={() => set(p.id, 'Cart', qty(p.id, 'Cart') + 1)}
              >
                <ShoppingBag size={15} />{' '}
                {p.stock ? 'Cart' + (qty(p.id, 'Cart') ? ' · ' + qty(p.id, 'Cart') : '') : 'Sold out'}
              </button>
            </div>
          </article>
        ))}
      </div>
      {!!modal.length && (
        <Modal
          title={modal.length === 1 ? 'Product details' : 'Compare pieces'}
          wide={modal.length > 1}
          close={() => show([])}
        >
          <div className="compare">
            {modal.map((id) => (
              <div key={id}>
                <Details p={get(db.products, id)} />
                <button
                  className="btn small mt-4"
                  onClick={() => {
                    void set(id, 'List', 1)
                    show([])
                  }}
                >
                  Add to list
                </button>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}
export function Shopping() {
  const {
      v: { db },
      go,
    } = useSpace(),
    { set, picks, qty } = usePicks()
  const [tab, select] = useState('List')
  const items = picks.filter((i) => i.kind === tab)
  const total = items.reduce((n, i) => n + get(db.products, i.product).price * i.qty, 0)
  return (
    <section className="panel stack">
      <div className="between">
        <div className="row">
          {['List', 'Cart', 'Saved'].map((k) => (
            <button
              key={k}
              className={'btn small ' + (tab === k ? '' : 'ghost')}
              onClick={() => select(k)}
            >
              {k} ({picks.filter((i) => i.kind === k).length})
            </button>
          ))}
        </div>
        <button className="link" onClick={() => go('shop')}>
          Catalogue <ArrowRight size={16} />
        </button>
      </div>
      {!items.length && (
        <Empty>
          This room’s {tab.toLowerCase()} collection is empty. Add pieces from the catalogue.
        </Empty>
      )}
      {items.map((i) => {
        const p = get(db.products, i.product)
        return (
          <div className="line item cart" key={i.id}>
            <ProductArt p={p} />
            <div>
              <b>{p.name}</b>
              <small>
                {pkr(p.price)} per {p.unit} · {p.stock ? p.vendor : 'Unavailable'}
              </small>
              <div className="row mt-2">
                {tab !== 'Saved' && (
                  <>
                    <button
                      className="icon"
                      aria-label="Decrease quantity"
                      onClick={() => set(p.id, tab, i.qty - 1)}
                    >
                      <Minus size={15} />
                    </button>
                    {i.qty}
                    <button
                      className="icon"
                      aria-label="Increase quantity"
                      onClick={() => set(p.id, tab, i.qty + 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </>
                )}
                {tab !== 'Cart' && (
                  <button
                    className="link"
                    disabled={!p.stock}
                    onClick={() => set(p.id, 'Cart', i.qty + qty(p.id, 'Cart'))}
                  >
                    Add to cart
                  </button>
                )}
                <button className="icon" aria-label="Remove item" onClick={() => set(p.id, tab, 0)}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            <b>{pkr(p.price * i.qty)}</b>
          </div>
        )
      })}
      {!!items.length && (
        <div className="between">
          <h3>Goods · {pkr(total)}</h3>
          {tab !== 'Saved' && (
            <button
              className="btn"
              onClick={() => {
                sessionStorage.setItem('quoteMode', tab)
                go('request')
              }}
            >
              Request quote <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}
      <small>
        Indicative goods subtotal at current sample prices. Labour, delivery and contingency are
        separate. No checkout charge.
      </small>
    </section>
  )
}
