import { ArrowRight, Camera, Layers, Sparkles } from 'lucide-react'
import { Brand } from '@/components/ui'
import Welcome from '@/components/Welcome'
import { hosted } from '@/lib/server'
import { localShowcaseEnabled } from '@/lib/site-mode'
import style from './image-home.module.css'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<{ sign?: string }> }) {
  const query = await searchParams
  if (localShowcaseEnabled()) return <Welcome hosted={hosted} />
  if (query.sign === 'in' && hosted) return <Welcome hosted={hosted} demoAllowed={false} accountOnly />

  return (
    <main className={style.page}>
      <nav className={style.nav} aria-label="Main navigation">
        <Brand />
        <div className={style.navLinks}>
          <a className="link" href="/photo-studio">
            Analyse
          </a>
          <a className="link" href="/image-generation">
            Generate or edit
          </a>
          <a className="link" href="/image-generation#products">
            Furniture
          </a>
          <a className="link" href="/workspace">
            Project Workspace
          </a>
        </div>
      </nav>
      <header className={style.hero}>
        <div>
          <span className="kicker">Free room image tools</span>
          <h1>See what your room could be.</h1>
          <p>
            Analyse a photo, choose the furniture you want, and see it in a new room image or your
            current space.
          </p>
          <a className="btn" href="/image-generation">
            Generate or edit a room image <ArrowRight size={18} />
          </a>
        </div>
        <img
          src="/lounge.webp"
          alt="Living room with a cream sofa, coffee table and a warm palette"
          width={1448}
          height={1086}
        />
      </header>
      <section className={style.tools} aria-label="Free room tools">
        <a href="/photo-studio">
          <Camera aria-hidden="true" />
          <strong>Analyse a photo</strong>
          <span>Measure colours and brightness on your device, or try live AI on the sample.</span>
        </a>
        <a href="/image-generation">
          <Sparkles aria-hidden="true" />
          <strong>Generate or edit</strong>
          <span>Leave the photo blank to generate, or add one to edit.</span>
        </a>
        <a href="/image-generation#products">
          <Layers aria-hidden="true" />
          <strong>Choose furniture</strong>
          <span>Add the products you want to see in your image.</span>
        </a>
      </section>
      <footer className={style.footer}>
        No demo login or payment. Live AI is subject to free-tier limits.{' '}
        <a className="link" href="/model-lab">
          How recommendations work
        </a>
      </footer>
    </main>
  )
}
