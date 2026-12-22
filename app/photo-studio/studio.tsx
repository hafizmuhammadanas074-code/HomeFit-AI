'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { AITrial } from '@/components/AITrial'
import { photoRecommendation, roomGoals, type RoomGoal } from '@/lib/task-recommendations'
import common from '../compare-plans/comparison.module.css'
import styles from './studio.module.css'
const photo = '/lounge.webp'
function summarize(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 72
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw Error('Canvas unavailable')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>()
  let brightness = 0,
    dark = 0,
    bright = 0
  const count = data.length / 4
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    const tone = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    brightness += tone
    dark += +(tone <= 0.25)
    bright += +(tone >= 0.75)
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const group = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 }
    group.r += r
    group.g += g
    group.b += b
    group.n++
    buckets.set(key, group)
  }
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0')
  return {
    palette: [...buckets.values()]
      .sort((a, b) => b.n - a.n)
      .slice(0, 5)
      .map(({ r, g, b, n }) => ({
        color: '#' + hex(r / n) + hex(g / n) + hex(b / n),
        share: Math.round((100 * n) / count),
      })),
    tone:
      brightness / count < 0.35
        ? 'Mostly dark'
        : brightness / count > 0.65
          ? 'Mostly bright'
          : 'Mid-tone overall',
    dark: Math.round((100 * dark) / count),
    bright: Math.round((100 * bright) / count),
  }
}
export function PhotoStudio() {
  const [goal, setGoal] = useState<RoomGoal>('brighten')
  const [split, setSplit] = useState(50)
  const [source, setSource] = useState(photo)
  const [uploadError, setUploadError] = useState('')
  const upload = useRef<HTMLInputElement>(null)
  const [analysis, setAnalysis] = useState<ReturnType<typeof summarize> | null>(null)
  const [failed, setFailed] = useState(false)
  const slider = useId(),
    note = useId()
  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      try {
        if (image.naturalWidth * image.naturalHeight > 24_000_000) throw Error()
        setAnalysis(summarize(image))
      } catch {
        setFailed(true)
      }
    }
    image.onerror = () => setFailed(true)
    image.src = source
    return () => {
      image.onload = null
      image.onerror = null
      if (source !== photo) URL.revokeObjectURL(source)
    }
  }, [source])
  return (
    <>
      <div className={styles.inputBar}>
        <label htmlFor="analyse-photo">Choose a photo (optional)</label>
        <input
          id="analyse-photo"
          ref={upload}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0]
            if (!file) return
            if (
              !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
              file.size > 6_000_000
            ) {
              setUploadError('Choose a JPEG, PNG or WebP photo up to 6 MB.')
              e.currentTarget.value = ''
              return
            }
            setUploadError('')
            setAnalysis(null)
            setFailed(false)
            setSource(URL.createObjectURL(file))
          }}
        />
        {source !== photo && (
          <button
            type="button"
            className="link"
            onClick={() => {
              if (upload.current) upload.current.value = ''
              setUploadError('')
              setAnalysis(null)
              setFailed(false)
              setSource(photo)
            }}
          >
            Use sample instead
          </button>
        )}
        <small>Your chosen photo stays on this device.</small>
        {uploadError && <p role="alert">{uploadError}</p>}
      </div>
      <div className={common.grid}>
        <section className={common.card} aria-labelledby="treatment-heading">
          <div className={common.details}>
            <h2 id="treatment-heading">Original vs. warm colours</h2>
            <div className={styles.frame}>
              <img
                src={source}
                width={1448}
                height={1086}
                alt={source === photo ? 'Sample living room with a cream sofa' : 'Your selected photo'}
              />
              <img
                src={source}
                width={1448}
                height={1086}
                alt=""
                className={styles.warm}
                style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}
              />
              {split > 0 && split < 100 && (
                <span aria-hidden="true" className={styles.divider} style={{ left: split + '%' }} />
              )}
            </div>
            <div className={styles.labels} aria-hidden="true">
              <span>Warm treatment</span>
              <span>Original</span>
            </div>
            <label htmlFor={slider}>Warm treatment coverage</label>
            <input
              className={styles.slider}
              id={slider}
              type="range"
              min={0}
              max={100}
              value={split}
              aria-valuetext={split + '% warm treatment'}
              aria-describedby={note}
              onChange={(e) => setSplit(e.currentTarget.valueAsNumber)}
            />
            <p id={note}>This changes the colours of the same photo. It is not a generated redesign.</p>
          </div>
        </section>
        <section className={common.card} aria-labelledby="pixels-heading">
          <div className={common.details}>
            <p className="kicker">On-device analysis</p>
            <h2 id="pixels-heading">What the pixels show</h2>
            <div role="status">
              {failed ? (
                <p>Pixel analysis is unavailable on this device.</p>
              ) : analysis ? (
                <>
                  <p>
                    <strong>{analysis.tone}</strong> · {analysis.dark}% dark tones · {analysis.bright}%
                    bright tones
                  </p>
                  <h3>Dominant colour groups</h3>
                  <ul role="list" aria-label="Measured palette" className={styles.palette}>
                    {analysis.palette.map(({ color, share }) => (
                      <li key={color}>
                        <i aria-hidden="true" style={{ backgroundColor: color }} />
                        <code>{color.toUpperCase()}</code>
                        <span>{share}%</span>
                      </li>
                    ))}
                  </ul>
                  <p>Percentages describe the sampled pixels, not room lighting or surface sizes.</p>
                </>
              ) : (
                <p>Reading colours from the photo…</p>
              )}
            </div>
          </div>
        </section>
      </div>
      <section className={styles.recommendations} aria-labelledby="photo-recommendation">
        <h2 id="photo-recommendation">Recommended for your task</h2>
        <label htmlFor={note + '-task'}>What are you working on?</label>
        <select id={note + '-task'} value={goal} onChange={(e) => setGoal(e.target.value as RoomGoal)}>
          {Object.entries(roomGoals).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <p aria-live="polite">
          {analysis
            ? photoRecommendation(goal, analysis)
            : failed
              ? 'Choose a different photo for recommendations based on its colours.'
              : 'Reading the photo for recommendations…'}
        </p>
        {analysis && (
          <a className="link" href="/image-generation">
            Try these ideas in Image Generation
          </a>
        )}
      </section>
      <section className={styles.gemini} aria-labelledby="gemini-heading">
        <h2 id="gemini-heading">Sample room observations</h2>
        <p>
          Send the bundled public sample to Gemini to identify furniture and finishes. Your chosen photo
          stays local.
        </p>
        <AITrial
          feature="recognition"
          signIn={() => {
            window.location.href = '/?sign=in'
          }}
        />
      </section>
    </>
  )
}
