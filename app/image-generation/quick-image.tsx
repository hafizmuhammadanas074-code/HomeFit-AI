'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Sparkles } from 'lucide-react'
import type { ImageRoom } from '@/lib/image-studio-plan'
import style from './quick-image.module.css'

type Status = {
  ready: boolean
  member: boolean
  remaining: number
  rooms: ImageRoom[]
  sample: ImageRoom
}
type Result = { url: string; edited: boolean; original: string }
const sample = '/lounge.webp'
const signIn = '/?sign=in&target=image-generation'

export function QuickImage() {
  const [state, setState] = useState<Status>()
  const [room, setRoom] = useState('')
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
          <details>
            <summary>
              {active.products.length} products included ·{' '}
              {active.id === 'sample' ? 'sample plan' : 'selected room plan'}
            </summary>
            <ul>
              {active.products.map(({ name, qty }, i) => (
                <li key={i}>
                  {qty} × {name}
                </li>
              ))}
            </ul>
          </details>
        )}
        <div>
          {state?.member ? (
            <>
              <label htmlFor="studio-photo">Add a photo (optional)</label>
              <input
                ref={upload}
                type="file"
                id="studio-photo"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(e) => choose(e.currentTarget.files?.[0])}
              />
            </>
          ) : (
            <p>
              <a className="link" href={signIn}>
                Sign in to add your own photo
              </a>
            </p>
          )}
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
            : 'All listed products are included in the request. The result is an AI concept, not an exact catalogue render.'}
        </p>
        <button type="submit" className="btn" disabled={!state?.ready || !state.remaining || busy}>
          <Sparkles size={18} aria-hidden="true" />{' '}
          {busy ? 'Creating image…' : editing ? 'Edit photo' : 'Generate room image'}
        </button>
        {busy && <p role="status">Cloudflare is working on it. This can take a moment.</p>}
        {state && (!state.ready || !state.remaining) && !busy && (
          <p role="status">
            {!state.ready
              ? 'Image Generation is temporarily unavailable.'
              : state.member
                ? 'No image tries are left today.'
                : 'No guest image tries are available. Sign in for more.'}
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
              <img
                src={result.url}
                alt={result.edited ? 'AI-edited room' : 'AI-generated room concept'}
              />
              <figcaption>{result.edited ? 'AI edit' : 'Generated room'}</figcaption>
            </figure>
            <a className="link" href={result.url} download="homefit-room.webp">
              Download image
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
