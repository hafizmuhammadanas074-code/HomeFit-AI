import type { Metadata } from 'next'
import { Brand } from '@/components/ui'
import styles from './chat.module.css'
import { Chat } from './chat'

export const metadata: Metadata = {
  title: 'Design Chat | HomeFit AI',
  description: 'Ask for practical ideas about your room by typing or speaking.',
}

export default function Page() {
  return (
    <main className={styles.page}>
      <nav aria-label="Design Chat navigation" className={styles.links}>
        <Brand />
        <a className="link" href="/image-generation">
          Image Generation
        </a>
      </nav>
      <header>
        <p className="kicker">Room design help</p>
        <h1>Design Chat</h1>
        <p>Describe your room and what you want to change. Ask a follow-up without starting over.</p>
      </header>
      <Chat />
    </main>
  )
}
