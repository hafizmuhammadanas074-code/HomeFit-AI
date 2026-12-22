'use client'

import { useRef, useState } from 'react'
import { ArrowRight, HardHat, Home, ShieldCheck } from 'lucide-react'
import { problem, send } from '@/components/ui'
import styles from './showcase.module.css'

type Role = 'customer' | 'worker' | 'admin'
type Profile = { key: string; role: Role; name: string; detail: string }
const order = ['customer', 'admin', 'worker'] as const
const headings = { customer: 'Customer', admin: 'Administrator', worker: 'Worker' }
const guides = {
  customer: 'Compare three plans, revise one, build a shopping list, and request or accept a quote.',
  admin: 'Review worker approval, assign the customer’s request, and confirm a simulated payment.',
  worker: 'Review an assigned job, send a quote, schedule it, and show progress through to completion.',
}
const icon = { customer: Home, admin: ShieldCheck, worker: HardHat }

export function DemoRoles({ profiles }: { profiles: Profile[] }) {
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const inFlight = useRef(false)

  async function open(profile: Profile) {
    if (inFlight.current) return
    inFlight.current = true
    setPending(profile.key)
    setError('')
    try {
      const result = await send('auth', { type: 'demo', actor: profile.key })
      if (result.role !== profile.role)
        throw Error('This demo profile has changed. Pick another profile.')
      location.assign('/desk/' + profile.role + (profile.role === 'customer' ? '#studio' : '#jobs'))
    } catch (e) {
      setError(problem(e))
      inFlight.current = false
      setPending('')
    }
  }

  return (
    <section aria-label="Showcase profiles">
      <div className={styles.roles}>
        {order.map((role, index) => {
          const Icon = icon[role]
          return (
            <article className={styles.role} key={role}>
              <div className="kicker">
                <Icon size={18} aria-hidden="true" /> {index + 1}. {headings[role]}
              </div>
              <p>{guides[role]}</p>
              <div className={styles.profiles}>
                {profiles
                  .filter((p) => p.role === role)
                  .map((p) => (
                    <button
                      className="btn small ghost"
                      key={p.key}
                      type="button"
                      disabled={!!pending}
                      onClick={() => void open(p)}
                    >
                      <span>
                        {pending === p.key ? 'Opening…' : p.name}
                        <small>{p.detail}</small>
                      </span>
                      <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  ))}
              </div>
            </article>
          )
        })}
      </div>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <details className={styles.run}>
        <summary>Suggested walkthrough</summary>
        <ol>
          <li>
            As Amina, open her bedroom plan. Select <b>Generate new options</b> and revise it to cost 15%
            less.
          </li>
          <li>
            Request a quote, then click <b>Switch demo profile</b> and choose Hira to assign it to Bilal.
          </li>
          <li>As Bilal, review the job and submit a quote. Switch back to Amina to accept it.</li>
          <li>
            As Bilal, schedule, start and finish the job. As Amina, submit a simulated payment; as Hira,
            confirm it.
          </li>
        </ol>
      </details>
    </section>
  )
}
