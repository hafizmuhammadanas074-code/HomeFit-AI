import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { AITrial } from '@/components/AITrial'
import { Brand } from '@/components/ui'
import { roomPreviewSettings } from '@/lib/room-preview'
import { hosted } from '@/lib/server'
import styles from '../compare-plans/comparison.module.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Image Generation | HomeFit AI',
  description: 'Generate a sample room or edit a private room photo you uploaded.',
}

export default function Page() {
  const ready = hosted && !!roomPreviewSettings()
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="Image Generation navigation">
        <Brand />
        <a className="link" href="/photo-studio">
          Back to Photo Studio
        </a>
      </nav>
      <header className={styles.hero}>
        <span className="kicker">Create a concept or edit a photo</span>
        <h1>Image Generation</h1>
        <p>
          Generate a new sample room from a description, or edit a photo of your own room. A preview does
          not replace your original.
        </p>
      </header>
      <div className={styles.grid}>
        <article className={styles.card}>
          <div className={styles.details}>
            <h2>Generate a sample room</h2>
            <p>
              Try a new room image without uploading anything. Only a preset description goes to the
              provider.
            </p>
            <AITrial feature="generation" />
          </div>
        </article>
        <article className={styles.card}>
          <div className={styles.details}>
            <h2>Edit an uploaded photo</h2>
            <p>
              Sign in as a customer, open a saved room, and upload a photo under Original photos. Then
              open Image Generation, describe the changes, and choose whether to send the photo.
            </p>
            <p>
              Edits are for visual inspiration. You can download the result, but it isn’t saved over the
              original.
            </p>
            {ready ? (
              <a className="btn" href="/?sign=in&target=studio">
                Open Design Studio <ArrowRight size={17} />
              </a>
            ) : (
              <p role="status">
                Image editing is not active yet. The provider connection is still needed.
              </p>
            )}
          </div>
        </article>
      </div>
    </main>
  )
}
