'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Sparkles } from 'lucide-react'
import type { ImageRoom, StudioProduct } from '@/lib/image-studio-plan'
import { imageLimitMessage } from '@/lib/image-limit-message'
import { nextFurniture, roomGoals, type RoomGoal } from '@/lib/task-recommendations'
import style from './quick-image.module.css'
import { CompareResult } from './compare-result'

type Status = {
  ready: boolean
  member: boolean
  remaining: number
  dailyLimit?: number
  limitReason?: string | null
  rooms: ImageRoom[]
  sample: ImageRoom
  products?: StudioProduct[]
}
type Result = { url: string; edited: boolean; original: string }
const sample = '/lounge.webp'
const signIn = '/?sign=in&target=image-generation'

export function QuickImage() {
  const [state, setState] = useState<Status>()
  const [goal, setGoal] = useState<RoomGoal>('furnish')
  const [room, setRoom] = useState('')
  const [chosen, setChosen] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [file, setFile] = useState<File>()
  const [source, setSource] = useState('')
  const [result, setResult] = useState<Result>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  const urls = useRef<string[]>([])
  const upload = useRef<HTMLInputElement>(null)
  const output = useRef<HTMLDivElement>(null)
  const active = state?.rooms.find((item) => item.id === room) ?? state?.sample
  const editing = !!source
  const catalogue = state?.products ?? []
  const matches = catalogue.filter((p) =>
    [p.name, p.category, p.material].some((s) => s.toLowerCase().includes(search.trim().toLowerCase()))
  )
  const chosenProducts = catalogue.filter((p) => chosen.includes(p.id))
  const recommendation = active && nextFurniture(goal, active, catalogue, chosenProducts)
  const included = chosenProducts.length
    ? chosenProducts.map((p) => ({ name: p.name, qty: 1 }))
    : (active?.products ?? [])

  async function refresh(signal?: AbortSignal, chooseFirst = false) {
    const response = await fetch('/api/image-studio', { cache: 'no-store', signal })
    if (!response.ok) throw new Error('Couldn’t load Image Generation. Try again.')
    const data: Status = await response.json()
    setState(data)
    if (chooseFirst) setRoom(data.rooms[0]?.id ?? 'sample')
  }
  useEffect(() => {
    const init = new AbortController()
    const allocated = urls.current
    void refresh(init.signal, true).catch((e) => {
      if (!init.signal.aborted) setMessage(e.message)
    })
    return () => {
      init.abort()
      request.current?.abort()
      allocated.forEach(URL.revokeObjectURL)
    }
  }, [])

  useEffect(() => {
    if (result && window.matchMedia('(max-width: 670px)').matches)
      output.current?.scrollIntoView({ block: 'start' })
  }, [result])

  function choose(next?: File, samplePhoto = false) {
    setMessage('')
    setResult(undefined)
    setFile(next)
    if (!next && upload.current) upload.current.value = ''
    if (!next) {
      setSource(samplePhoto ? sample : '')
      return
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type) || next.size > 3_000_000) {
      if (upload.current) upload.current.value = ''
      setSource('')
      setFile(undefined)
      setMessage('Choose a JPEG, PNG or WebP photo up to 3 MB.')
      return
    }
    const url = URL.createObjectURL(next)
    urls.current.push(url)
    setSource(url)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current || !active || !state?.ready || !state.remaining) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setMessage('')
    setResult(undefined)
    const data = new FormData()
    data.set('room', active.id)
    data.set('consent', '1')
    if (chosenProducts.length) data.set('products', chosenProducts.map((p) => p.id).join(','))
    if (file) data.set('photo', file)
    else if (editing) data.set('samplePhoto', '1')
    try {
      const response = await fetch('/api/image-studio', {
        method: 'POST',
        body: data,
        headers: { 'x-homefit': '1' },
        signal: controller.signal,
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw Error(typeof body?.error === 'string' ? body.error : 'The image could not be created.')
      }
      if (!response.headers.get('content-type')?.startsWith('image/webp'))
        throw Error('The image could not be displayed.')
      const url = URL.createObjectURL(await response.blob())
      urls.current.push(url)
      setResult({ url, edited: editing, original: source })
    } catch (e) {
      if (!controller.signal.aborted)
        setMessage(e instanceof Error ? e.message : 'The image could not be created.')
    } finally {
      if (!controller.signal.aborted) {
        await refresh(controller.signal).catch(() => {})
        setBusy(false)
      }
      request.current = null
    }
  }

  return (
    <section id="ai-trial" className={style.studio} aria-labelledby="quick-image-heading">
      <form onSubmit={submit} className={style.controls}>
        <h2 id="quick-image-heading">Create your room image</h2>
        {state?.rooms.length ? (
          <label>
            Product list
            <select value={room} disabled={busy} onChange={(e) => setRoom(e.target.value)}>
              <option value="sample">Sample room</option>
              {state.rooms.map((item, i) => (
                <option key={item.id} value={item.id}>
                  {item.label} {i + 1} · selected plan
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {active && (
          <section className={style.recommendations} aria-labelledby="image-recommendation">
            <h3 id="image-recommendation">Recommended for your task</h3>
            <label>
              What are you working on?
              <select value={goal} onChange={(e) => setGoal(e.target.value as RoomGoal)}>
                {Object.entries(roomGoals).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div aria-live="polite">
              <p>
                {editing
                  ? 'Keep the room layout and preview changes to a few pieces at a time.'
                  : 'Start with a few key pieces, then generate a room concept to see them together.'}
              </p>
              {recommendation && chosen.length < 12 && (
                <p>
                  <strong>{recommendation.product.name}.</strong> {recommendation.reason}
                </p>
              )}
              {!recommendation && chosen.length > 0 && (
                <p>Review your selections before creating the image.</p>
              )}
            </div>
            {recommendation && chosen.length < 12 && (
              <button
                type="button"
                className="choice"
                disabled={busy}
                onClick={() => setChosen((list) => [...list, recommendation.product.id].slice(0, 12))}
              >
                Add {recommendation.product.name}
              </button>
            )}
            <small>
              Suggestions use the {active.id === 'sample' ? 'sample living room' : 'selected room plan'},
              not the contents of a photo.
            </small>
          </section>
        )}
        {catalogue.length > 0 && (
          <details id="products" open className={style.catalogue}>
            <summary>
              Choose furniture
              {chosenProducts.length ? ' · ' + chosenProducts.length + ' added' : ' (optional)'}
            </summary>
            <label>
              Find a product
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <div
              className={style.productList}
              role="group"
              aria-label="Furniture and finishes"
              tabIndex={0}
            >
              {matches.length ? (
                matches.map((item) => (
                  <label key={item.id}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(item.id)}
                      disabled={busy || (chosen.length >= 12 && !chosen.includes(item.id))}
                      onChange={(e) => {
                        setChosen((list) =>
                          e.target.checked
                            ? [...list, item.id].slice(0, 12)
                            : list.filter((id) => id !== item.id)
                        )
                      }}
                    />
                    <span>
                      <strong>{item.name}</strong>
                      <small>
                        {item.category} · {item.material}
                      </small>
                    </span>
                  </label>
                ))
              ) : (
                <p>No matching products.</p>
              )}
            </div>
            {chosenProducts.length > 0 && (
              <div className={style.selected} aria-label="Selected products">
                {chosenProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="choice"
                    disabled={busy}
                    aria-label={'Remove ' + p.name}
                    onClick={() => setChosen((list) => list.filter((id) => id !== p.id))}
                  >
                    {p.name} ×
                  </button>
                ))}
              </div>
            )}
            <small>
              Add up to 12 items. If you leave this blank, we use the current room plan or sample
              products.
            </small>
          </details>
        )}
        {active && (
          <details>
            <summary>
              {included.length} products included ·{' '}
              {chosenProducts.length
                ? 'your selection'
                : active.id === 'sample'
                  ? 'sample plan'
                  : 'selected room plan'}
            </summary>
            <ul>
              {included.map(({ name, qty }, i) => (
                <li key={i}>
                  {qty} × {name}
                </li>
              ))}
            </ul>
          </details>
        )}
        <div>
          <label htmlFor="studio-photo">Add a photo (optional)</label>
          <input
            ref={upload}
            type="file"
            id="studio-photo"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={(e) => choose(e.currentTarget.files?.[0])}
          />
          <div className="hf-comparison-links">
            {source !== sample && (
              <button
                type="button"
                disabled={busy}
                className="link"
                onClick={() => choose(undefined, true)}
              >
                Use sample photo
              </button>
            )}
            {editing && (
              <button type="button" disabled={busy} className="link" onClick={() => choose()}>
                Remove photo
              </button>
            )}
          </div>
        </div>
        <p className={style.note}>
          {editing
            ? 'Selecting Edit photo sends this image to Cloudflare. Your original is not overwritten or saved by this tool.'
            : 'Selected products guide the image. It’s a visual concept, not an exact catalogue render.'}
        </p>
        <button type="submit" className="btn" disabled={!state?.ready || !state.remaining || busy}>
          <Sparkles size={18} aria-hidden="true" />{' '}
          {busy ? 'Creating image…' : editing ? 'Edit photo' : 'Generate room image'}
        </button>
        {busy && <p role="status">Creating your image. This can take a moment.</p>}
        {state?.ready && !!state.remaining && !!state.dailyLimit && !busy && (
          <p className={style.note} role="status">
            {state.remaining} {state.remaining === 1 ? 'free image try' : 'free image tries'} left today.
          </p>
        )}
        {state && (!state.ready || !state.remaining) && !busy && (
          <p role="status">
            {!state.ready
              ? 'Image Generation is temporarily unavailable.'
              : state.member && state.limitReason !== 'site'
                ? 'No image tries are left today.'
                : imageLimitMessage(state.limitReason)}
          </p>
        )}
        {state && !state.member && !state.remaining && state.ready && state.limitReason !== 'site' && (
          <p>
            <a href={signIn} className="link">
              Sign in for free daily tries
            </a>
          </p>
        )}
        {message && (
          <div className="notice" role="alert">
            {message}
            {!state && (
              <p>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setMessage('')
                    void refresh(undefined, true).catch((e) => setMessage(e.message))
                  }}
                >
                  Try again
                </button>
              </p>
            )}
          </div>
        )}
      </form>
      <div className={style.preview}>
        {result ? (
          <div className={style.results} ref={output} aria-live="polite">
            {result.edited && (
              <figure>
                <img src={result.original} alt="Original room photo" />
                <figcaption>Original</figcaption>
              </figure>
            )}
            <figure>
              <img src={result.url} alt={result.edited ? 'Edited room' : 'Generated room concept'} />
              <figcaption>{result.edited ? 'Edited room' : 'Generated room'}</figcaption>
            </figure>
            <a className="link" href={result.url} download="homefit-room.webp">
              Download image
            </a>
            {result.edited && <CompareResult original={result.original} edited={result.url} />}
            <a className="link" href="/workspace">
              Plan this room in Project Workspace
            </a>
          </div>
        ) : editing ? (
          <figure>
            <img src={source} alt="Photo selected for editing" />
            <figcaption>Selected photo</figcaption>
          </figure>
        ) : (
          <div className={style.empty}>
            <Sparkles size={30} aria-hidden="true" />
            <p>Your generated image will appear here.</p>
          </div>
        )}
      </div>
    </section>
  )
}
