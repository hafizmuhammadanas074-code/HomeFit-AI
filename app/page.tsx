import Welcome from '@/components/Welcome'
import { hosted } from '@/lib/server'
export const dynamic = 'force-dynamic'
export default function Page() {
  return <Welcome hosted={hosted} />
}
