import { redirect } from 'next/navigation'

// Keep old bookmarks working, without a separate chat page in the navigation.
export default function Page() {
  redirect('/#homefit-help')
}
