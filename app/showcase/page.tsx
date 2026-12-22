import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { localShowcaseEnabled } from '@/lib/site-mode'
import { Brand } from '@/components/ui'
import { accounts } from '@/lib/seed'
import { DemoRoles } from './roles'
import styles from '../compare-plans/comparison.module.css'

export const metadata: Metadata = {
  title: 'Project Showcase | HomeFit AI',
  description: 'Walk through a HomeFit project as the customer, worker and administrator.',
}

const profiles = accounts.map(({ key, role, name, detail }) => ({ key, role, name, detail }))

export const dynamic = 'force-dynamic'
export default function Page() {
  if (!localShowcaseEnabled()) redirect('/')
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="Showcase navigation">
        <Brand />
        <a className="link" href="/compare-plans">
          Compare two plans
        </a>
      </nav>
      <header className={styles.hero}>
        <span className="kicker">One demo workspace · No passwords</span>
        <h1>Show the whole HomeFit project.</h1>
        <p>
          Use these fictional profiles in the same browser to follow one project from room design to
          completed work. Switching profiles keeps the demo’s progress. No real accounts or payments are
          involved.
        </p>
      </header>
      <DemoRoles profiles={profiles} />
      <section className={styles.model} aria-labelledby="live-tools">
        <h2 id="live-tools">Show the AI tools</h2>
        <ul>
          <li>
            <a className="link" href="/photo-studio#ai-trial">
              Photo Studio
            </a>
            : run one live Gemini analysis of the bundled room photo.
          </li>
          <li>
            <a className="link" href="/image-generation#ai-trial">
              Image Generation
            </a>
            : generate a new sample room or edit the supplied photo with Cloudflare. Both share one guest
            image try.
          </li>
          <li>
            <a className="link" href="/model-lab">
              Model Lab
            </a>
            : switch between households to see the recommendation model change its rankings. No quota
            needed.
          </li>
        </ul>
        <p>
          Only the bundled sample goes to a provider in the showcase. Editing a photo you uploaded
          requires a regular customer sign-in.
        </p>
      </section>
    </main>
  )
}
