'use client'

import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { MessageCircle, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { helpAreaForPath } from '@/lib/help-pages'
import styles from '../app/design-chat/chat.module.css'

const Chat = dynamic(() => import('../app/design-chat/chat').then((module) => module.Chat), {
  loading: () => (
    <p className={styles.loading} role="status">
      Opening chat…
    </p>
  ),
  ssr: false,
})

export function FloatingHelp() {
  const [open, setOpen] = useState(false)
  const [started, setStarted] = useState(false)
  const bubble = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const dialogId = useId()
  const pathname = usePathname()

  function showChat() {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
    setStarted(true)
    setOpen(true)
  }

  function closeChat() {
    if (dialog.current?.open) dialog.current.close()
    setOpen(false)
    if (window.location.hash === '#homefit-help') {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search
      )
    }
    bubble.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (window.location.hash === '#homefit-help') showChat()
    function openFromLink() {
      if (window.location.hash === '#homefit-help') showChat()
    }
    window.addEventListener('hashchange', openFromLink)
    return () => window.removeEventListener('hashchange', openFromLink)
  }, [pathname])

  return (
    <>
      <button
        ref={bubble}
        type="button"
        className={styles.bubble}
        aria-label="Open HomeFit help chat"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={showChat}
      >
        <MessageCircle aria-hidden="true" size={24} strokeWidth={2.15} />
      </button>
      <dialog
        ref={dialog}
        id={dialogId}
        aria-labelledby={title}
        className={styles.helpDialog}
        onCancel={(event) => {
          event.preventDefault()
          closeChat()
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeChat()
        }}
      >
        <div className={styles.helpShell}>
          <header className={styles.helpHeader}>
            <MessageCircle aria-hidden="true" size={19} />
            <div>
              <h2 id={title}>HomeFit Help</h2>
              <p>Ask a question, type or speak.</p>
            </div>
            <button
              type="button"
              aria-label="Close help chat"
              onClick={closeChat}
              className={styles.helpClose}
            >
              <X aria-hidden="true" size={21} />
            </button>
          </header>
          {started && <Chat active={open} area={helpAreaForPath(pathname ?? '')} />}
        </div>
      </dialog>
    </>
  )
}
