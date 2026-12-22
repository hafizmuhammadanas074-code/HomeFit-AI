import type { Metadata } from 'next'
import { Brand } from '@/components/ui'
import { PhotoStudio } from './studio'
import styles from '../compare-plans/comparison.module.css'
export const metadata: Metadata = {
  title: 'Photo Studio | HomeFit AI',
  description: 'Measure a sample photo, then see how Gemini describes the room.',
}
export default function Page() {
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="Photo Studio navigation">
        <Brand />
        <a className="link" href="/image-generation">
          Image Generation
        </a>
        <a className="link" href="/model-lab">
          Open Model Lab
        </a>
      </nav>
      <header className={styles.hero}>
        <span className="kicker">Free photo analysis</span>
        <h1>Room Photo Studio</h1>
        <p>
          Choose your own photo for on-device colours and brightness, or try live Gemini analysis on the
          bundled sample.
        </p>
        <a className="link" href="#ai-trial">
          Skip to Gemini photo analysis
        </a>
      </header>
      <PhotoStudio />
    </main>
  )
}
