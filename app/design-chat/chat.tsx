'use client'

import { Mic, MicOff, Send, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ChatMessage } from '@/lib/design-chat'
import type { HelpArea } from '@/lib/help-pages'
import styles from './chat.module.css'

type Recognizer = {
  start(): void
  stop(): void
  abort(): void
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}
type VoiceWindow = Window & {
  SpeechRecognition?: new () => Recognizer
  webkitSpeechRecognition?: new () => Recognizer
}
const speechInput = () =>
  (window as VoiceWindow).SpeechRecognition || (window as VoiceWindow).webkitSpeechRecognition
const ideas: Record<string, [string, string]> = {
  images: ['How do I generate a room image?', 'How can I edit a room photo?'],
  photos: ['What does photo analysis show?', 'How do I analyse my own room?'],
  workspace: ['How do I start a new room plan?', 'Where can I see my saved plans?'],
  compare: ['How do I compare room plans?', 'What should I check before choosing a plan?'],
  estimate: ['How does the renovation estimate work?', 'What measurements should I take?'],
}
const generalIdeas = ['What can I do in HomeFit?', 'Help me make a small room feel brighter.']
const maxLength = 700

export function Chat({ active, area }: { active: boolean; area: HelpArea }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [mic, setMic] = useState({ supported: false, active: false })
  const [speaker, setSpeaker] = useState(false)
  const [readAloud, setReadAloud] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [locale, setLocale] = useState('en-PK')
  const [status, setStatus] = useState<{ ready: boolean; remaining: number }>()
  const [loading, setLoading] = useState(true)
  const recording = useRef<Recognizer | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlight = useRef<AbortController | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const output = useRef<HTMLDivElement>(null)

  async function refresh(signal?: AbortSignal) {
    try {
      const response = await fetch('/api/design-chat', { cache: 'no-store', signal })
      if (!response.ok) throw Error()
      const next = await response.json()
      if (typeof next?.ready !== 'boolean' || typeof next?.remaining !== 'number') throw Error()
      setStatus(next)
    } catch {
      if (!signal?.aborted) setStatus(undefined)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    setMic({ supported: Boolean(speechInput()), active: false })
    setSpeaker('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window)
    void refresh(controller.signal)
    return () => {
      controller.abort()
      inFlight.current?.abort()
      if (timer.current) clearTimeout(timer.current)
      if (recording.current) {
        recording.current.onend = null
        recording.current.onresult = null
        recording.current.onerror = null
        recording.current.abort()
      }
      window.speechSynthesis?.cancel()
    }
  }, [])

  useEffect(() => {
    if (output.current) output.current.scrollTop = output.current.scrollHeight
  }, [messages, busy])

  useEffect(() => {
    if (active) return
    const recognition = recording.current
    if (recognition) {
      recognition.onend = null
      recognition.onerror = null
      recognition.onresult = null
      recording.current = null
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
      recognition.abort()
      setMic((current) => ({ ...current, active: false }))
    }
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }, [active])

  function speak(text: string) {
    if (!speaker || recording.current || !field.current?.closest('dialog')?.open) return
    try {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      const lang = /[\u0600-\u06FF]/.test(text) ? 'ur-PK' : 'en'
      const installedVoice = window.speechSynthesis
        .getVoices()
        .find((voice) => voice.lang.toLowerCase().startsWith(lang.slice(0, 2)))
      utterance.lang = installedVoice?.lang ?? (lang === 'en' ? 'en-US' : lang)
      if (installedVoice) utterance.voice = installedVoice
      utterance.onstart = () => setSpeaking(true)
      utterance.onend = () => setSpeaking(false)
      utterance.onerror = (event) => {
        setSpeaking(false)
        if (event.error !== 'canceled' && event.error !== 'interrupted')
          setNotice('Your device could not read this reply aloud. You can still read it below.')
      }
      window.speechSynthesis.speak(utterance)
    } catch {
      setNotice('Your device could not read this reply aloud.')
    }
  }

  function listen() {
    if (recording.current) {
      try {
        recording.current.stop()
      } catch {
        /* already stopping */
      }
      return
    }
    const Constructor = speechInput()
    if (!Constructor || inFlight.current) return
    let recognition: Recognizer
    try {
      recognition = new Constructor()
    } catch {
      setNotice('The microphone could not start. You can type instead.')
      return
    }
    window.speechSynthesis?.cancel()
    setSpeaking(false)
    setNotice('')
    recognition.lang = locale
    recognition.continuous = false
    recognition.interimResults = false
    const finish = () => {
      if (recording.current !== recognition) return
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
      recording.current = null
      setMic((current) => ({ ...current, active: false }))
    }
    recognition.onresult = (event) => {
      if (recording.current !== recognition) return
      const words = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? '')
        .join(' ')
        .trim()
      if (!words) return
      setDraft((saved) => [saved.trim(), words].filter(Boolean).join(' ').slice(0, maxLength))
      field.current?.focus()
    }
    recognition.onerror = (event) => {
      if (recording.current !== recognition) return
      if (event.error !== 'aborted')
        setNotice(
          event.error === 'not-allowed'
            ? 'Microphone access was denied. Allow it in your browser or type instead.'
            : 'Couldn’t capture speech. Try the microphone again or type instead.'
        )
      finish()
    }
    recognition.onend = finish
    recording.current = recognition
    try {
      recognition.start()
      setMic((current) => ({ ...current, active: true }))
      timer.current = setTimeout(() => {
        if (recording.current !== recognition) return
        recognition.abort()
        finish()
        setNotice('Listening ended. Tap the microphone to try again or type instead.')
      }, 25_000)
    } catch {
      finish()
      setNotice('The microphone could not start. You can type instead.')
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = draft.trim()
    if (!question || !status?.ready || !status.remaining || recording.current || inFlight.current) return
    const controller = new AbortController()
    inFlight.current = controller
    setBusy(true)
    setNotice('')
    const user: ChatMessage = { role: 'user', text: question }
    try {
      const response = await fetch('/api/design-chat', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'x-homefit': '1' },
        signal: controller.signal,
        body: JSON.stringify({ consent: true, area, messages: [...messages.slice(-8), user] }),
      })
      const data = await response.json().catch(() => null)
      if (typeof data?.remaining === 'number') setStatus({ ready: true, remaining: data.remaining })
      if (!response.ok || typeof data?.text !== 'string')
        throw Error(typeof data?.error === 'string' ? data.error : 'Couldn’t get a reply. Try again.')
      const reply: ChatMessage = { role: 'model', text: data.text }
      setMessages((prior) => [...prior, user, reply].slice(-20))
      setDraft('')
      if (readAloud) speak(data.text)
    } catch (error) {
      if (!controller.signal.aborted) {
        setNotice(error instanceof Error ? error.message : 'Couldn’t get a reply. Try again.')
        await refresh(controller.signal)
      }
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false)
        field.current?.focus()
      }
      inFlight.current = null
    }
  }

  return (
    <section className={styles.panel} aria-label="Help conversation">
      {!messages.length && (
        <div className={styles.links} aria-label="Questions to try">
          {(ideas[area] ?? generalIdeas).map((idea) => (
            <button
              key={idea}
              type="button"
              className="choice"
              disabled={busy || mic.active}
              onClick={() => {
                setDraft(idea)
                field.current?.focus()
              }}
            >
              {idea}
            </button>
          ))}
        </div>
      )}
      <div role="log" aria-label="Conversation" className={styles.transcript} ref={output}>
        {messages.map(({ role, text }, i) => (
          <div className={role === 'user' ? styles.visitor : styles.reply} key={i}>
            <strong>{role === 'user' ? 'You' : 'HomeFit'}</strong>
            <p dir="auto">{text}</p>
            {role === 'model' && speaker && (
              <button className="link" type="button" disabled={mic.active} onClick={() => speak(text)}>
                <Volume2 size={16} aria-hidden="true" /> Listen to reply
              </button>
            )}
          </div>
        ))}
        {busy && <p role="status">Getting a reply…</p>}
      </div>
      <form onSubmit={send} className={styles.form}>
        <label htmlFor="chat-question">How can I help?</label>
        <textarea
          id="chat-question"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          ref={field}
          rows={3}
          dir="auto"
          required
          maxLength={maxLength}
          disabled={busy}
          aria-describedby="chat-privacy"
        />
        <div className={styles.links}>
          <button
            type="submit"
            className="btn"
            disabled={busy || mic.active || !draft.trim() || !status?.ready || !status.remaining}
          >
            <Send size={17} aria-hidden="true" /> Send
          </button>
          {mic.supported && (
            <button type="button" className="choice" onClick={listen} disabled={busy}>
              {mic.active ? (
                <MicOff size={17} aria-hidden="true" />
              ) : (
                <Mic size={17} aria-hidden="true" />
              )}
              {mic.active ? 'Stop listening' : 'Use microphone'}
            </button>
          )}
          {speaking && (
            <button
              type="button"
              className="link"
              onClick={() => {
                window.speechSynthesis.cancel()
                setSpeaking(false)
              }}
            >
              Stop audio
            </button>
          )}
        </div>
        <div className={styles.links}>
          {mic.supported && (
            <label>
              Speech language{' '}
              <select
                value={locale}
                onChange={(event) => setLocale(event.target.value)}
                disabled={mic.active}
              >
                <option value="en-PK">English (Pakistan)</option>
                <option value="en-US">English (US)</option>
                <option value="ur-PK">Urdu</option>
              </select>
            </label>
          )}
          {speaker && (
            <label>
              <input
                type="checkbox"
                checked={readAloud}
                onChange={(event) => setReadAloud(event.target.checked)}
              />{' '}
              Read replies aloud
            </label>
          )}
        </div>
        <small id="chat-privacy">
          Sending shares your question, recent messages and current page type with Gemini. HomeFit
          doesn’t save this chat. Google may use free-tier inputs to improve its products, so don’t
          include private details. Microphone audio may be processed by your browser’s speech service.
          Review the transcript before sending.
        </small>
        {mic.active && <p role="status">Listening…</p>}
        {!loading && !mic.supported && (
          <small>
            Microphone dictation is unavailable in this browser. Type here or use your keyboard’s
            dictation.
          </small>
        )}
        <div aria-live="polite">
          {loading
            ? 'Checking available replies…'
            : status?.ready
              ? status.remaining > 0
                ? status.remaining + ' free replies available.'
                : 'No free replies are left right now. Limits reset at 00:00 UTC.'
              : 'Chat is temporarily unavailable.'}
          {!loading && !status && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setLoading(true)
                void refresh()
              }}
            >
              Check again
            </button>
          )}
        </div>
        {notice && <p role="alert">{notice}</p>}
      </form>
      {messages.length > 0 && (
        <button
          type="button"
          className="link"
          disabled={busy || mic.active}
          onClick={() => {
            window.speechSynthesis?.cancel()
            setSpeaking(false)
            setMessages([])
            setNotice('')
            setDraft('')
            field.current?.focus()
          }}
        >
          Clear conversation
        </button>
      )}
    </section>
  )
}
