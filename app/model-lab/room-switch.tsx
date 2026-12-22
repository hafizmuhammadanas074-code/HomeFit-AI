'use client'
import { useState } from 'react'
import styles from '../compare-plans/comparison.module.css'
import lab from './model-lab.module.css'
type Preset = {
  id: string
  label: string
  summary: string
  items: { id: string; name: string; price: string; reason: string }[]
}
export function RoomSwitch({ presets }: { presets: Preset[] }) {
  const [index, set] = useState(0)
  const selected = presets[index]
  return (
    <section className={styles.card} aria-labelledby="ranked-results">
      <div className={styles.details}>
        <fieldset className={lab.picker}>
          <legend>Choose a sample room</legend>
          <div>
            {presets.map((p, i) => (
              <label key={p.id}>
                <input type="radio" name="lab-room" checked={i === index} onChange={() => set(i)} />
                {p.label}
              </label>
            ))}
          </div>
        </fieldset>
        <h2 id="ranked-results" aria-live="polite">
          Top picks for: {selected.label}
        </h2>
        <p>{selected.summary}</p>
        <ol role="list" className={styles.pieces} aria-label="Ranked products">
          {selected.items.map((item, i) => (
            <li key={item.id}>
              <div>
                <strong>
                  {i + 1}. {item.name}
                </strong>
                <small>{item.price}</small>
              </div>
              <p>{item.reason}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
