import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { Brand, RoomArt, Swatches } from '@/components/ui'
import { seed } from '@/lib/seed'
import { getPlan, pkr } from '@/lib/types'
import styles from './comparison.module.css'

export const metadata: Metadata = {
  title: 'Compare two plans | HomeFit AI',
  description: 'See how room size, needs and budget change two HomeFit design plans.',
}

const example = seed()
const samples = example.rooms.map((room) => {
  const plan = getPlan(example, room)
  if (!plan) throw new Error('A sample plan is required for each example room.')
  return { room, plan }
})

export default function ComparePlans() {
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="Comparison navigation">
        <Brand />
        <a className="link" href="/image-generation">
          Open image tools <ArrowRight size={17} />
        </a>
      </nav>
      <header className={styles.hero}>
        <span className="kicker">Two example homes · Balanced tier</span>
        <h1>Same planner. Two different rooms.</h1>
        <p>
          Compare the inputs, recommendations and costs. The two examples show how room size, budget and
          household needs change the plan.
        </p>
      </header>
      <div className={styles.grid}>
        {samples.map(({ room, plan }) => (
          <article className={styles.card} key={room.id}>
            <div className={styles.photo}>
              <RoomArt room={room.type} />
              <small>Style inspiration, not a generated result</small>
            </div>
            <div className={styles.details}>
              <h2>{room.type === 'Bedroom' ? 'Compact bedroom' : 'Family living room'}</h2>
              <dl className={styles.facts}>
                <div>
                  <dt>Room size</dt>
                  <dd>{plan.brief.dimensions}</dd>
                </div>
                <div>
                  <dt>Room budget</dt>
                  <dd>{pkr(plan.brief.target)}</dd>
                </div>
                <div>
                  <dt>Style</dt>
                  <dd>{plan.brief.style}</dd>
                </div>
                <div>
                  <dt>Balanced estimate</dt>
                  <dd>{pkr(plan.cost.total)}</dd>
                </div>
              </dl>
              <div className={styles.palette}>
                <span>Suggested palette</span>
                <Swatches palette={plan.palette} />
              </div>
              <h3>What drove the plan</h3>
              <ul className={styles.reasons}>
                {plan.reasons.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
              <h3>What it suggested</h3>
              <ul className={styles.pieces}>
                {plan.items.slice(0, 3).map((item) => (
                  <li key={item.product}>
                    <div>
                      <strong>{item.name}</strong>
                      <small>
                        {pkr(item.price)} per {item.unit}
                      </small>
                    </div>
                    <p>{item.reason}</p>
                  </li>
                ))}
              </ul>
              <h3>Layout direction</h3>
              <p>{plan.layout}</p>
            </div>
          </article>
        ))}
      </div>
      <p className={styles.disclaimer}>
        Prices are illustrative. Confirm measurements and costs before buying.
      </p>
      <p>
        <a className="btn" href="/image-generation">
          Open Image Generation <ArrowRight size={17} />
        </a>
      </p>
    </main>
  )
}
