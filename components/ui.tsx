'use client'
import { useRef, useEffect, ReactNode } from 'react'
import { X, PackageOpen } from 'lucide-react'
import type { Product } from '@/lib/types'
export function Brand() {
  return (
    <a className="brand" href="/" aria-label="HomeFit AI home">
      <svg
        viewBox="0 0 40 40"
        width="39"
        height="39"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinejoin="round"
      >
        <path d="M3 35V15L20 3l17 12v20H3Zm9 0V19L26 9m-14 14h15V11m0 12v12" />
      </svg>
      HomeFit<span>AI</span>
    </a>
  )
}
export function RoomArt({
  room,
  children,
  className = '',
}: {
  room: string
  children?: ReactNode
  className?: string
}) {
  const i = ['Bedroom', 'Kitchen', 'Study', 'Dining room'].indexOf(room)
  return (
    <div
      role="img"
      aria-label={i < 0 ? 'Living room inspiration' : room + ' inspiration'}
      className={'roomArt ' + className}
      style={{
        backgroundImage: 'url(/' + (i < 0 ? 'lounge' : 'rooms') + '.webp)',
        backgroundSize: i < 0 ? 'cover' : '202% 202%',
        backgroundPosition:
          i < 0 ? 'center' : (i % 2 ? '99.7%' : '0.3%') + ' ' + (i > 1 ? '99.7%' : '0.3%'),
      }}
    >
      {children}
    </div>
  )
}
export function Swatches({ palette }: { palette: string[] }) {
  return (
    <div className="swatches">
      {palette.map((c, i) => (
        <i key={i} title={c} style={{ backgroundColor: c }} />
      ))}
    </div>
  )
}
export function ProductArt({ p }: { p: Product }) {
  return (
    <div
      className="productArt"
      role="img"
      aria-label={p.name + ' · illustrative image'}
      style={
        p.image >= 0
          ? {
              backgroundImage: 'url(/collection.webp)',
              backgroundPosition:
                ((p.image % 4) * 100) / 3 + '% ' + (Math.floor(p.image / 4) * 100) / 3 + '%',
            }
          : {}
      }
    >
      {p.image < 0 && (
        <>
          <PackageOpen />
          <small>{p.category} · Illustration</small>
        </>
      )}
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const el = ref.current!
    const previous = document.activeElement
    if (previous instanceof HTMLElement && !el.contains(previous)) opener.current = previous
    el.showModal()
    return () => el.close()
  }, [])
  function dismiss() {
    ref.current?.close()
    close()
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true })
  }
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss()
      }}
    >
      <div className="inside">
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" onClick={dismiss} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Field({
  name,
  label,
  def = '',
  type = 'text',
  min,
  max,
  step,
  required = false,
  placeholder,
  options,
  help,
}: {
  name: string
  label: string
  def?: string | number | null
  type?: string
  min?: number
  max?: number
  step?: string
  required?: boolean
  placeholder?: string
  options?: readonly string[]
  help?: string
}) {
  const props = { name, defaultValue: def ?? '', required }
  return (
    <label>
      {label}
      {required ? ' *' : ''}
      {options ? (
        <select {...props}>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea {...props} maxLength={1300} placeholder={placeholder} />
      ) : (
        <input
          {...props}
          type={type}
          min={min}
          max={max}
          step={step}
          maxLength={type === 'password' ? 128 : 100}
          placeholder={placeholder}
        />
      )}
      {help && <small>{help}</small>}
    </label>
  )
}
export function dataOf(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form)) as Record<string, string>
}
export async function send(endpoint: string, body?: unknown) {
  const r = await fetch('/api/' + endpoint, {
    method: body ? 'POST' : 'GET',
    headers:
      body instanceof FormData
        ? { 'X-HomeFit': '1' }
        : { 'Content-Type': 'application/json', 'X-HomeFit': '1' },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })
  const json = await r.json().catch(() => ({ error: 'Unable to load the server response.' }))
  if (!r.ok || json.error) throw new Error(json.error || 'Try again.')
  return json
}
export const problem = (e: unknown) => (e instanceof Error ? e.message : 'Request failed.')
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
