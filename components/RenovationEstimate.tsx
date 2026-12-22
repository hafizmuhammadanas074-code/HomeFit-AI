'use client'
import { useRef, useState, type FormEvent } from 'react'
import { calculateRenovationEstimate, estimateLimits } from '@/lib/renovation-estimate'
import { pkr } from '@/lib/types'
import { useSpace } from './context'

const range = (a: number, b: number) => (a === b ? pkr(a) : pkr(a) + ' to ' + pkr(b))
export function RenovationEstimate() {
  const {
    v: {
      db: { services },
    },
    room,
    go,
  } = useSpace()
  const next = useRef(1)
  const [rows, setRows] = useState([0])
  const [result, setResult] = useState<ReturnType<typeof calculateRenovationEstimate>>()
  const [error, setError] = useState('')
  const cap = Math.min(estimateLimits.services, services.length)
  function reset() {
    setError('')
    setResult(undefined)
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    reset()
    const form = new FormData(event.currentTarget)
    const low = form.get('materials-low')
    const high = form.get('materials-high')
    try {
      if ((low === '') !== (high === ''))
        throw new Error('Enter both materials amounts, or leave both blank.')
      setResult(
        calculateRenovationEstimate(
          services,
          rows.map((id) => ({
            serviceId: String(form.get('service-' + id) ?? ''),
            lowDays: Number(form.get('low-' + id)),
            highDays: Number(form.get('high-' + id)),
          })),
          Number(low),
          Number(high)
        )
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to calculate an estimate.')
    }
  }
  return (
    <section className="panel stack hf-estimate">
      <h2>Plan your renovation budget</h2>
      <p>
        Pick the trades you need and enter how many days each might take. You don’t need to create a room
        first.
      </p>
      {!cap ? (
        <p>Service rates are not available yet.</p>
      ) : (
        <form className="stack" onSubmit={submit} onChange={reset}>
          {rows.map((id, index) => (
            <fieldset className="stack" key={id}>
              <legend>Service {index + 1}</legend>
              <label>
                Trade
                <select
                  aria-label={rows.length === 1 ? 'Trade' : 'Trade ' + (index + 1)}
                  name={'service-' + id}
                  required
                  defaultValue=""
                >
                  <option value="" disabled>
                    Choose a trade
                  </option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {pkr(s.rate)} / day
                    </option>
                  ))}
                </select>
              </label>
              <div className="split">
                <label>
                  Fewest days
                  <input
                    name={'low-' + id}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={estimateLimits.workdays}
                    step={1}
                    required
                  />
                </label>
                <label>
                  Most days
                  <input
                    name={'high-' + id}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={estimateLimits.workdays}
                    step={1}
                    required
                  />
                </label>
              </div>
              {rows.length > 1 && (
                <button
                  className="link"
                  type="button"
                  aria-label={'Remove service ' + (index + 1)}
                  onClick={() => {
                    reset()
                    setRows((xs) => xs.filter((x) => x !== id))
                  }}
                >
                  Remove service
                </button>
              )}
            </fieldset>
          ))}
          {rows.length < cap && (
            <button
              className="link"
              type="button"
              onClick={() => {
                reset()
                const id = next.current++
                setRows((xs) => [...xs, id])
              }}
            >
              Add another service
            </button>
          )}
          <b>Materials allowance (optional)</b>
          <small>Leave both fields blank for a labour-only estimate.</small>
          <div className="split">
            <label>
              Low amount (PKR)
              <input
                name="materials-low"
                type="number"
                inputMode="numeric"
                min={0}
                max={estimateLimits.materials}
                step={1}
              />
            </label>
            <label>
              High amount (PKR)
              <input
                name="materials-high"
                type="number"
                inputMode="numeric"
                min={0}
                max={estimateLimits.materials}
                step={1}
              />
            </label>
          </div>
          <div>
            <button className="btn" type="submit">
              Calculate estimate
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
      <div aria-live="polite">
        {result && (
          <>
            <h3>Estimated budget</h3>
            <p>
              <b>{range(result.totalLow, result.totalHigh)}</b>
            </p>
            {result.lines.map((x) => (
              <div className="line between" key={x.service.id}>
                <span>{x.service.name}</span>
                <b>{range(x.low, x.high)}</b>
              </div>
            ))}
            <div className="line between">
              <span>Labour</span>
              <b>{range(result.labourLow, result.labourHigh)}</b>
            </div>
            <div className="line between">
              <span>Materials</span>
              <b>{range(result.materialsLow, result.materialsHigh)}</b>
            </div>
            <p>
              For planning only, not a quote. Based on catalogue day rates and your inputs; excludes
              delivery, taxes and site-specific charges.
            </p>
            <button
              className="btn ghost"
              onClick={() => {
                if (!room) return go('new')
                sessionStorage.setItem('quoteMode', 'Service')
                go('request', room.id)
              }}
            >
              {room ? 'Open quote request' : 'Add a room to request a quote'}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
