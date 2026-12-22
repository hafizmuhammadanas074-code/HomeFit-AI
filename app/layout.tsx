import type { Metadata } from 'next'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource-variable/newsreader/wght.css'
import '@fontsource-variable/newsreader/wght-italic.css'
import './style.css'
import './guide.css'
import { FloatingHelp } from '@/components/FloatingHelp'
export const metadata: Metadata = {
  title: 'HomeFit AI · Personalised interiors',
  description: 'Plan your rooms, explore furnishings, and coordinate renovation work in one place.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <FloatingHelp />
      </body>
    </html>
  )
}
