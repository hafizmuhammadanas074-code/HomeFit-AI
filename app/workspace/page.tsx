import type { Metadata } from 'next'
import { ArrowRight, Armchair, ClipboardList, Sparkles } from 'lucide-react'
import { redirect } from 'next/navigation'
import { Brand } from '@/components/ui'
import { session } from '@/lib/server'
import { Problem } from '@/lib/types'
import styles from '../compare-plans/comparison.module.css'
import workspace from './workspace.module.css'
export const metadata: Metadata = {
  title: 'Project Workspace | HomeFit AI',
  description: 'Plan a room, shortlist furniture and track renovation quotes.',
}
export const dynamic = 'force-dynamic'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ open?: string; start?: string }>
}) {
  const query = await searchParams
  if (query.open === '1') {
    const c = await session().catch((e) => {
      if (e instanceof Problem && [401, 403, 404].includes(e.status)) return null
      throw e
    })
    if (!c) redirect('/?sign=in&target=' + (query.start === '1' ? 'new-project' : 'workspace'))
    redirect('/desk/' + c.me.role + (c.me.role === 'customer' && query.start === '1' ? '#new' : ''))
  }
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="Project Workspace navigation">
        <Brand />
        <a className="link" href="/image-generation">
          Image Generation
        </a>
      </nav>
      <header className={styles.hero}>
        <span className="kicker">Free project tools · Private workspace</span>
        <h1>Plan a room from first idea to finished job.</h1>
        <p>
          Compare priced designs, decide what to buy, and keep renovation quotes and updates together. A
          free account saves your work and gives each person the access they need.
        </p>
        <div className="hf-comparison-links">
          <a className="btn" href="/workspace?open=1&start=1">
            Start a room plan <ArrowRight size={18} />
          </a>
          <a className="link" href="/workspace?open=1">
            Open my workspace
          </a>
        </div>
      </header>
      <div className={workspace.cards}>
        <article className={styles.card}>
          <div className={styles.details}>
            <Sparkles aria-hidden="true" />
            <h2>Design</h2>
            <p>
              Get three priced plans, revise one without losing the others, and ask Gemini for optional
              design advice.
            </p>
            <a className="link" href="/compare-plans">
              Compare two example plans
            </a>
          </div>
        </article>
        <article className={styles.card}>
          <div className={styles.details}>
            <Armchair aria-hidden="true" />
            <h2>Furnish</h2>
            <p>Compare fit and prices, save favourites, and build a shopping list for each room.</p>
            <a className="link" href="/image-generation#products">
              Browse furniture
            </a>
          </div>
        </article>
        <article className={styles.card}>
          <div className={styles.details}>
            <ClipboardList aria-hidden="true" />
            <h2>Renovate</h2>
            <p>
              Estimate labour and materials, request a quote, then follow assignments and progress in the
              role-based workspace.
            </p>
            <a className="link" href="/renovation">
              Estimate a job without signing in
            </a>
          </div>
        </article>
      </div>
      <p className={styles.disclaimer}>
        Photo tools stay public. Worker and administrator functions require their own accounts. HomeFit
        has no live payment checkout.
      </p>
    </main>
  )
}
