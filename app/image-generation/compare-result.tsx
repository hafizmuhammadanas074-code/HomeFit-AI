'use client'

import { useId, useState } from 'react'
import styles from './quick-image.module.css'

export function CompareResult({ original, edited }: { original: string; edited: string }) {
  const [split, setSplit] = useState(50)
  const slider = useId()
  return (
    <details className={styles.compareBox}>
      <summary>Compare original and edited image</summary>
      <div className={styles.compareFrame} aria-hidden="true">
        <img src={original} alt="" />
        <img
          src={edited}
          alt=""
          className={styles.compareLayer}
          style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}
        />
        {split > 0 && split < 100 && <span style={{ left: split + '%' }} />}
      </div>
      <label htmlFor={slider}>Edited image coverage</label>
      <input
        id={slider}
        type="range"
        min={0}
        max={100}
        value={split}
        aria-valuetext={split + '% edited image'}
        onChange={(e) => setSplit(e.currentTarget.valueAsNumber)}
      />
      <small>Left: edited image. Right: original. The edit can change apparent scale and details.</small>
    </details>
  )
}
