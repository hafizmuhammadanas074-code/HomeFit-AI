'use client'
import { createContext, useContext, useState, FormEvent, ReactNode } from 'react'
import { Room, View } from '@/lib/types'
import { dataOf } from './ui'
type Workspace = {
  v: View
  room?: Room
  busy: boolean
  go: (tab: string, room?: string) => void
  run: (data: Record<string, unknown> | FormData, msg?: string) => Promise<string | undefined>
  refresh: () => void
}
export const Context = createContext<Workspace | null>(null)
export function useSpace() {
  return useContext(Context)!
}
export function Form({
  children,
  onSave,
  className = 'stack',
}: {
  children: ReactNode
  onSave: (d: Record<string, string>, form: HTMLFormElement) => void
  className?: string
}) {
  const { busy } = useSpace()
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    onSave(dataOf(e.currentTarget), e.currentTarget)
  }
  return (
    <form onSubmit={save}>
      <fieldset className={className} disabled={busy}>
        {children}
      </fieldset>
    </form>
  )
}
export function Upload({ kind, record }: { kind: string; record: string }) {
  const { v, run, busy } = useSpace()
  return (
    <label className="upload">
      {kind === 'Room'
        ? 'Add a room photo'
        : kind === 'Receipt'
          ? 'Attach a fictional receipt'
          : 'Add progress evidence'}
      <input
        type="file"
        disabled={busy}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (!file) return
          const d = new FormData()
          d.set('kind', kind)
          d.set('key', record)
          d.set('actor', v.me.id)
          d.set('file', file)
          void run(d, 'Photo saved')
          e.target.value = ''
        }}
      />
      <small>JPEG, PNG or WebP · 3 MB maximum</small>
    </label>
  )
}
export function Photos({ record }: { record: string }) {
  const { v, run, busy } = useSpace()
  const [confirm, setConfirm] = useState<string | null>(null)
  const provider = v.visionProvider === 'gemini' ? 'Google Gemini' : 'Groq'
  return (
    <div className="row photos">
      {v.db.media
        .filter(
          (m) =>
            m.room === record ||
            m.job === record ||
            v.db.jobs.find((j) => j.id === record)?.share === m.id
        )
        .map((m) => (
          <div key={m.id}>
            <a target="_blank" rel="noreferrer" href={'/api/media?id=' + m.id}>
              <img alt={m.kind + ' photo'} src={'/api/media?id=' + m.id} />
            </a>
            <small>{m.kind} photo</small>
            {v.vision && m.kind === 'Room' && m.owner === v.me.id && (
              <div>
                <button
                  className="link"
                  type="button"
                  aria-expanded={confirm === m.id}
                  onClick={() => setConfirm(confirm === m.id ? null : m.id)}
                >
                  Analyse this photo
                </button>
                {confirm === m.id && (
                  <div className="notice">
                    <p>
                      Send this photo to {provider} to suggest visible room features. Avoid photos with
                      faces or personal details.{' '}
                      {provider === 'Google Gemini' && (
                        <>
                          Google may use inputs to improve its products on the free tier.{' '}
                          <a
                            href="https://aistudio.google.com/docs/terms#unpaid-services"
                            target="_blank"
                            rel="noreferrer"
                          >
                            Google’s data-use terms
                          </a>
                          .
                        </>
                      )}
                    </p>
                    <button
                      className="btn small"
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const d = new FormData()
                        d.set('kind', 'Analyse')
                        d.set('actor', v.me.id)
                        d.set('key', m.id)
                        d.set('consent', '1')
                        setConfirm(null)
                        void run(d, 'Room observations saved')
                      }}
                    >
                      Send photo for analysis
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
    </div>
  )
}
