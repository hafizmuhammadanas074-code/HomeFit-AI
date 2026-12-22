'use client'
import { useRef, useState, type FormEvent } from 'react'
import { Sparkles } from 'lucide-react'
import { problem } from './ui'

export function DesignAdvice({
  room,
  onUseRevision,
}: {
  room: string
  onUseRevision?: (request: string) => void
}) {
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<{ answer: string; revision: string }>()
  const [error, setError] = useState('')
  const inFlight = useRef(false)

  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    setAnswer(undefined)
    try {
      const r = await fetch('/api/design-advice', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'x-homefit': '1' },
        body: JSON.stringify({ room, question, consent: true }),
      })
      const data = await r.json().catch(() => null)
      if (!r.ok || typeof data?.answer !== 'string' || typeof data?.revision !== 'string')
        throw Error(typeof data?.error === 'string' ? data.error : 'The suggestion could not be loaded.')
      setAnswer(data)
    } catch (e) {
      setError(problem(e))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <details className="panel stack">
      <summary>
        <Sparkles size={17} aria-hidden="true" /> Ask Gemini about this room
      </summary>
      <form className="stack" onSubmit={run}>
        <label>
          What would you like help with?
          <textarea
            value={question}
            minLength={3}
            maxLength={240}
            required
            placeholder="How can I add storage without crowding the room?"
            onChange={(e) => setQuestion(e.target.value)}
            disabled={busy}
          />
        </label>
        <small>
          Asking sends your question, basic room measurements, style and selected product names to
          Gemini. No photos or account details are sent. Don’t include private details. This uses the
          same daily allowance as photo analysis.
        </small>
        <button className="btn small" disabled={busy}>
          {busy ? 'Asking Gemini…' : 'Send question to Gemini'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {answer && (
        <div className="notice" aria-live="polite">
          <p>
            <strong>Gemini suggestion:</strong> {answer.answer}
          </p>
          <p>Your plan hasn’t changed.</p>
          {onUseRevision && (
            <button className="link" type="button" onClick={() => onUseRevision(answer.revision)}>
              Use as a revision note
            </button>
          )}
        </div>
      )}
    </details>
  )
}
