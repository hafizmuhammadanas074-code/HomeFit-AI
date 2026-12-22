'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, Sparkles } from 'lucide-react'
import type { Media } from '@/lib/types'

export function RoomRedesign({
  actor,
  room,
  photos,
  provider,
}: {
  actor: string
  room: string
  photos: Media[]
  provider: 'Cloudflare' | 'OpenAI'
}) {
  const [selected, setSelected] = useState('')
  const [direction, setDirection] = useState('')
  const [consent, setConsent] = useState(false)
  const [result, setResult] = useState<{ url: string; photo: string }>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef<AbortController | null>(null)
  const objectUrl = useRef('')
  const photo = photos.some((item) => item.id === selected) ? selected : photos[0]?.id
  useEffect(
    () => () => {
      inFlight.current?.abort()
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    },
    []
  )

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!photo || !consent || inFlight.current) return
    const controller = new AbortController()
    inFlight.current = controller
    setError('')
    setBusy(true)
    setConsent(false)
    try {
      const response = await fetch('/api/media/redesign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-homefit': '1' },
        signal: controller.signal,
        body: JSON.stringify({ actor, room, photo, direction, consent: true }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(
          typeof body?.error === 'string' ? body.error : 'Could not make a preview. Try again later.'
        )
      }
      if (!response.headers.get('content-type')?.startsWith('image/webp')) {
        throw new Error('The preview could not be displayed.')
      }
      const blob = await response.blob()
      if (controller.signal.aborted) return
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
      objectUrl.current = URL.createObjectURL(blob)
      setResult({ url: objectUrl.current, photo })
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : 'Could not make a preview.')
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false)
      if (inFlight.current === controller) inFlight.current = null
    }
  }

  return (
    <details>
      <summary>
        <span className="row">
          <Sparkles size={17} /> Image Generation · Edit a room photo
        </span>
      </summary>
      <p>
        Compare your photo with an illustrative redesign. Use your measurements and plan to check fit.
      </p>
      {!photo ? (
        <p>
          <Camera size={16} aria-hidden="true" /> Add a room photo above first.
        </p>
      ) : (
        <form className="hf-preview-form" onSubmit={submit}>
          <label>
            Source photo
            <select
              value={photo}
              disabled={busy}
              onChange={(e) => {
                setSelected(e.target.value)
                setConsent(false)
              }}
            >
              {photos.map((item, i) => (
                <option key={item.id} value={item.id}>
                  Room photo {i + 1}
                </option>
              ))}
            </select>
          </label>
          <div className="row" aria-label="Suggested edits">
            {['Make the palette warmer', 'Try a minimalist style', 'Swap in lighter furniture'].map(
              (idea) => (
                <button
                  key={idea}
                  type="button"
                  disabled={busy}
                  className="choice"
                  onClick={() => {
                    setDirection(idea)
                    setConsent(false)
                  }}
                >
                  {idea}
                </button>
              )
            )}
          </div>
          <label>
            What should change? (optional)
            <textarea
              value={direction}
              disabled={busy}
              maxLength={400}
              onChange={(e) => {
                setDirection(e.target.value)
                setConsent(false)
              }}
            />
          </label>
          <label className="hf-photo-consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              Send this photo and my notes to {provider} for this preview. I’ve removed faces and
              personal details.
            </span>
          </label>
          <button className="btn small" type="submit" disabled={busy || !consent}>
            {busy ? 'Preparing preview…' : 'Create redesign preview'}
          </button>
        </form>
      )}
      {busy && <p role="status">This can take a minute. Keep this page open.</p>}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <div className="hf-photo-comparison">
            <figure>
              <img src={'/api/media?id=' + encodeURIComponent(result.photo)} alt="Original room" />
              <figcaption>Original room</figcaption>
            </figure>
            <figure>
              <img src={result.url} alt="Illustrative redesign of the room" />
              <figcaption>Illustrative redesign</figcaption>
            </figure>
          </div>
          <small>This preview is not saved. It may not preserve exact measurements or fixtures.</small>
          <p>
            <a className="link" href={result.url} download="homefit-room-preview.webp">
              Download preview
            </a>
          </p>
        </>
      )}
    </details>
  )
}
