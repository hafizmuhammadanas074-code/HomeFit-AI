import type { Metadata } from 'next'
import { Brand } from '@/components/ui'
import { PhotoStudio } from './studio'
import styles from '../compare-plans/comparison.module.css'
export const metadata: Metadata = {
  title: 'Photo Studio | HomeFit AI',
  description: 'Measure photo colours and brightness, or view observations on a sample room.',
}
export default function Page() {
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="Photo Studio navigation">
        <Brand />
        <a className="link" href="/image-generation">
          Image Generation
        </a>
      </nav>
      <header className={styles.hero}>
        <span className="kicker">Free photo analysis</span>
        <h1>Room Photo Studio</h1>
        <p>
          Choose your own photo to measure colours and brightness, or get observations on the bundled
          sample.
        </p>
        <a className="link" href="#ai-trial">
          Analyse the sample room
        </a>
      </header>
      <PhotoStudio />
    </main>
  )
}
