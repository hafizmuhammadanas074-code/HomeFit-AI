'use client'

import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'

type Feature = 'recognition' | 'generation'
type ImageMode = 'generate' | 'edit'
type Count = boolean | { remaining: number; dailyLimit: number }
type Status = {
  enabled: Record<Feature, boolean>
  signedIn: boolean
  quota?: Record<Feature, Count>
}
const features = ['recognition', 'generation'] as const
const names = { recognition: 'Photo analysis', generation: 'Image generation' }

export function AITrial({
  profile = false,
  signIn,
  feature,
}: {
  profile?: boolean
  signIn?: () => void
  feature?: Feature
}) {
  const visible = feature ? [feature] : features
  const [open, setOpen] = useState(profile)
  const [status, setStatus] = useState<Status>()
  const [busy, setBusy] = useState<'recognition' | ImageMode>()
  const [message, setMessage] = useState('')
  const [observations, setObservations] = useState('')
  const [image, setImage] = useState<{ url: string; mode: ImageMode }>()
  const currentImage = useRef('')
  const inflight = useRef(false)

  async function refresh(signal?: AbortSignal) {
    const res = await fetch('/api/ai-trial', { cache: 'no-store', signal })
    if (!res.ok) throw Error()
    setStatus(await res.json())
  }

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    void refresh(controller.signal).catch(() => {
      if (!controller.signal.aborted) setMessage('Usage could not be loaded. Please try again.')
    })
    return () => controller.abort()
  }, [open])

  useEffect(
    () => () => {
      if (currentImage.current) URL.revokeObjectURL(currentImage.current)
    },
    []
  )

  async function run(feature: Feature, imageMode?: ImageMode) {
    if (inflight.current) return
    inflight.current = true
    setBusy(imageMode ?? (feature === 'generation' ? 'generate' : 'recognition'))
    setMessage('')
    try {
      const res = await fetch('/api/ai-trial', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'x-homefit': '1' },
        body: JSON.stringify({ feature, consent: true, imageMode }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw Error(typeof body?.error === 'string' ? body.error : 'The trial could not be completed.')
      }
      if (feature === 'recognition') {
        const body = await res.json()
        setObservations(body.observations)
      } else {
        if (currentImage.current) URL.revokeObjectURL(currentImage.current)
        currentImage.current = URL.createObjectURL(await res.blob())
        setImage({ url: currentImage.current, mode: imageMode ?? 'generate' })
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'The trial could not be completed.')
    } finally {
      await refresh().catch(() => {})
      setBusy(undefined)
      inflight.current = false
    }
  }

  const summary = (feature: Feature) => {
    if (!status?.enabled[feature]) return 'Not available yet'
    const quota = status.quota?.[feature]
    if (typeof quota === 'boolean') return quota ? '1 guest try available' : 'No guest tries available'
    if (quota) return `${quota.remaining} of ${quota.dailyLimit} left today`
    return 'Usage unavailable'
  }

  return (
    <section
      id={profile ? undefined : 'ai-trial'}
      className={profile ? 'panel stack' : 'bound panel stack hf-ai-trial'}
    >
      <div className="kicker">
        <Sparkles size={16} /> {profile ? 'AI usage' : 'No account needed'}
      </div>
      <h3>
        {profile
          ? 'Your AI allowances'
          : feature === 'generation'
            ? 'Free generation trial'
            : 'Try HomeFit’s room tools'}
      </h3>
      {!open ? (
        <>
          <p>
            {feature === 'generation'
              ? 'Generate a new sample image. Sign in for more tries.'
              : 'See what photo analysis notices in a sample room. Sign in for more tries.'}
          </p>
          <button type="button" className="btn small" onClick={() => setOpen(true)}>
            Open free trial
          </button>
        </>
      ) : (
        <>
          {!status && !message && <p role="status">Loading availability…</p>}
          {status && (
            <>
              <ul className="hf-ai-usage" role="list">
                {visible.map((feature) => (
                  <li key={feature}>
                    <span>{names[feature]}</span>
                    <strong>{summary(feature)}</strong>
                  </li>
                ))}
              </ul>
              {status.signedIn ? (
                <p>Daily allowances reset at midnight UTC and are subject to shared capacity.</p>
              ) : (
                <p>
                  Guest limits use this browser and a protected network identifier. Refreshing won’t
                  reset them.
                </p>
              )}
              {!profile && (
                <div className="hf-ai-actions">
                  {visible.includes('recognition') && status.enabled.recognition && (
                    <div className="stack">
                      <img
                        src="/lounge.webp"
                        alt="Sample living room used for the analysis trial"
                        width={360}
                        height={220}
                        loading="lazy"
                      />
                      <p>
                        Only this sample is sent to Gemini. No personal photo or account details are
                        sent.
                      </p>
                      <button
                        type="button"
                        className="btn small"
                        disabled={!!busy || !hasQuota(status.quota?.recognition)}
                        onClick={() => void run('recognition')}
                      >
                        {busy === 'recognition' ? 'Analysing…' : 'Send sample to Gemini'}
                      </button>
                    </div>
                  )}
                  {visible.includes('generation') && status.enabled.generation && (
                    <div className="stack">
                      <p>
                        Generate a room from a preset description, or send our bundled photo for an AI
                        edit. These share one guest image try; no personal data is sent.
                      </p>
                      <button
                        type="button"
                        className="btn small"
                        disabled={!!busy || !hasQuota(status.quota?.generation)}
                        onClick={() => void run('generation', 'generate')}
                      >
                        {busy === 'generate' ? 'Generating…' : 'Generate a sample room'}
                      </button>
                      <button
                        type="button"
                        className="btn small ghost"
                        disabled={!!busy || !hasQuota(status.quota?.generation)}
                        onClick={() => void run('generation', 'edit')}
                      >
                        {busy === 'edit' ? 'Editing…' : 'AI edit the sample photo'}
                      </button>
                    </div>
                  )}
                </div>
              )}
              {profile ? (
                <div className="hf-comparison-links">
                  <a className="link" href="/photo-studio#ai-trial">
                    Open photo analysis
                  </a>
                  <a className="link" href="/image-generation">
                    Open image generation
                  </a>
                </div>
              ) : (
                !status.signedIn &&
                signIn && (
                  <button type="button" className="link" onClick={signIn}>
                    Sign in for more tries
                  </button>
                )
              )}
            </>
          )}
          {message && (
            <div className="notice" role="status">
              <p>{message}</p>
              {!status && (
                <button
                  className="link"
                  type="button"
                  onClick={() => {
                    setMessage('')
                    void refresh().catch(() =>
                      setMessage('Usage could not be loaded. Please try again.')
                    )
                  }}
                >
                  Check availability again
                </button>
              )}
            </div>
          )}
          {observations && (
            <p className="notice" role="status">
              <strong>Gemini observations:</strong> {observations}
            </p>
          )}
          {image && (
            <div className="stack">
              {image.mode === 'edit' && (
                <figure>
                  <img src="/lounge.webp" alt="Original sample room" />
                  <figcaption>Original sample room</figcaption>
                </figure>
              )}
              <figure>
                <img
                  src={image.url}
                  alt={
                    image.mode === 'edit'
                      ? 'AI-edited sample room'
                      : 'Generated sample living-room concept'
                  }
                />
                <figcaption>
                  {image.mode === 'edit' ? 'AI-edited sample room' : 'Generated sample room'}
                </figcaption>
              </figure>
              <a className="link" href={image.url} download="homefit-sample.webp">
                Download concept
              </a>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function hasQuota(quota?: Count) {
  return typeof quota === 'boolean' ? quota : !!quota && quota.remaining > 0
}
