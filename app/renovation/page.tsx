import type { Metadata } from 'next'
import { Brand } from '@/components/ui'
import { EstimateCalculator } from '@/components/RenovationEstimate'
import { services } from '@/lib/catalog'
import style from '../compare-plans/comparison.module.css'

export const metadata: Metadata = {
  title: 'Renovation Estimator | HomeFit AI',
  description: 'Estimate renovation materials and labour with no account.',
}
export default function Page() {
  return (
    <main className={style.page}>
      <nav className={style.nav} aria-label="Renovation navigation">
        <Brand />
        <a className="link" href="/workspace">
          Project Workspace
        </a>
      </nav>
      <header className={style.hero}>
        <span className="kicker">Free renovation estimator</span>
        <h1>Budget a renovation before asking for quotes.</h1>
        <p>
          Use the guide rates to compare likely labour and material costs. Estimates are in PKR, not
          contractor quotes.
        </p>
      </header>
      <EstimateCalculator services={services} />
    </main>
  )
}
