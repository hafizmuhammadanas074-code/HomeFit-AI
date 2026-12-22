import type { Metadata } from 'next'
import { Brand } from '@/components/ui'
import styles from '../compare-plans/comparison.module.css'
import { QuickImage } from './quick-image'

export const metadata: Metadata = {
  title: 'Image Generation | HomeFit AI',
  description: 'Add a photo to edit it, or leave it blank to generate a room from your product list.',
}

export default function Page() {
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="Image Generation navigation">
        <Brand />
        <a className="link" href="/photo-studio">
          Photo analysis
        </a>
        <a className="link" href="/design-chat">
          Design Chat
        </a>
      </nav>
      <header className={styles.hero}>
        <span className="kicker">Free room image tools</span>
        <h1>Image Generation</h1>
        <p>
          Add a photo to edit it. Leave it blank to generate a new room using all the products in the
          selected plan.
        </p>
      </header>
      <QuickImage />
    </main>
  )
}
