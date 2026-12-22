import type { Metadata } from 'next'
import { Brand } from '@/components/ui'
import { rank } from '@/lib/planner'
import { seed } from '@/lib/seed'
import { getPlan, pkr } from '@/lib/types'
import evaluation from '@/ml/evaluation.json'
import model from '@/ml/model.json'
import { RoomSwitch } from './room-switch'
import styles from '../compare-plans/comparison.module.css'
export const metadata: Metadata = {
  title: 'Model Lab | HomeFit AI',
  description: 'See how the same trained model ranks furniture for different rooms.',
}
const example = seed()
const presets = example.rooms.map((room) => {
  const plan = getPlan(example, room)
  if (!plan) throw Error('Each example needs a plan')
  const brief = plan.brief
  return {
    id: room.id,
    label: room.type === 'Bedroom' ? 'Compact bedroom' : 'Family living room',
    summary: [brief.dimensions, pkr(brief.target), ...brief.needs].join(' · '),
    items: rank(example, room, brief, true)
      .filter((match) => match.eligible)
      .slice(0, 3)
      .flatMap((match) => {
        const item = example.products.find((product) => product.id === match.id)
        return item
          ? [{ id: item.id, name: item.name, price: pkr(item.price), reason: match.reason }]
          : []
      }),
  }
})
const features: Record<string, string> = {
  dimension: 'Furniture dimensions',
  room: 'Room type',
  affordability: 'Affordability',
  style: 'Style',
  colour: 'Colour',
  material: 'Material',
  durability: 'Durability',
  needs: 'Household needs',
  saved: 'Saved items',
}
const weights = model.features
  .map((key, i) => ({ key, weight: model.weights[i] }))
  .sort((a, b) => b.weight - a.weight)
  .slice(0, 3)
const percent = (n: number) => (100 * n).toFixed(1) + '%'
export default function Page() {
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="Model Lab navigation">
        <Brand />
        <a className="link" href="/compare-plans">
          See full example plans
        </a>
      </nav>
      <header className={styles.hero}>
        <span className="kicker">Model Lab · Product recommendations</span>
        <h1>Same catalogue. Different recommendations.</h1>
        <p>
          Switch rooms to see how size, budget and household needs change the top picks from the trained
          HomeFit model.
        </p>
      </header>
      <RoomSwitch presets={presets} />
      <details className={styles.model}>
        <summary>What the model learned</summary>
        <p>
          The largest positive weights were{' '}
          {weights.map(({ key, weight }) => features[key] + ' (+' + weight.toFixed(2) + ')').join(', ')}.
          These are model weights, not probabilities or customer ratings.
        </p>
        <p>
          On {evaluation.test.toLocaleString('en-US')} held-out synthetic examples, the model classified{' '}
          {percent(evaluation.accuracy)} correctly, compared with {percent(evaluation.majority_baseline)}{' '}
          for always predicting the most common label. This does not measure real customer satisfaction.
        </p>
        <p>
          The app filters out unsuitable, oversized or unavailable furniture and items above budget, then
          combines model scores with a small boost for core pieces. This page does not call an external
          AI service.
        </p>
      </details>
    </main>
  )
}
