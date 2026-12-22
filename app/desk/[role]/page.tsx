import { redirect } from 'next/navigation'
import { session, display } from '@/lib/server'
import { Problem } from '@/lib/types'
import Desk from '@/components/Desk'
export default async function Page({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params
  const c = await session().catch((e) => {
    if (e instanceof Problem && [401, 403, 404].includes(e.status)) return null
    throw e
  })
  if (!c) redirect('/?sign=in')
  if (c.me.role !== role) redirect('/desk/' + c.me.role)
  return <Desk initial={display(c)} />
}
