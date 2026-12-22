import { createHmac, randomBytes } from 'node:crypto'
import { isIP } from 'node:net'
import { cookies } from 'next/headers'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { Problem } from './types'

const features = ['recognition', 'generation'] as const
export type GuestFeature = (typeof features)[number] | 'chat'

const browserCookie = '__Host-hf_guest_trial'
const newFailure = () => new Problem('Free tries are temporarily unavailable.', 503)
const trialResponse = z.object({
  remaining: z.number().int().nonnegative(),
  dailyLimit: z.number().int().positive(),
  reserved: z.boolean(),
  limitReason: z.enum(['personal', 'network', 'guest_pool', 'site']).nullish(),
})

export function guestNetwork(req: Pick<Request, 'headers'>) {
  // Vercel sets this proxy-managed header. Never trust direct/client-controlled IP headers.
  const ip = req.headers.get('x-vercel-forwarded-for')?.trim() ?? ''
  if (isIP(ip) === 4) return ip
  if (isIP(ip) !== 6 || ip.includes('%')) return null
  const canonical = new URL('http://[' + ip + ']').hostname.slice(1, -1)
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(canonical)
  if (mapped) {
    const a = Number.parseInt(mapped[1], 16)
    const b = Number.parseInt(mapped[2], 16)
    return [a >> 8, a & 255, b >> 8, b & 255].join('.')
  }
  const [left, right] = canonical.split('::')
  const start = left ? left.split(':') : []
  const end = right ? right.split(':') : []
  const full =
    right === undefined
      ? start
      : [...start, ...Array<string>(8 - start.length - end.length).fill('0'), ...end]
  return full.slice(0, 4).join(':') + '::/64'
}

async function guestContext(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const secret = process.env.HOMEFIT_SERVER_KEY
  const network = process.env.VERCEL === '1' ? guestNetwork(req) : null
  if (!url || !key || !secret || !network) throw newFailure()
  const jar = await cookies()
  let browser = jar.get(browserCookie)?.value
  if (!browser || !/^[a-f0-9]{64}$/.test(browser)) {
    browser = randomBytes(32).toString('hex')
    jar.set(browserCookie, browser, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 365 * 86400,
    })
  }
  const pseudonym = (scope: string, value: string) =>
    createHmac('sha256', secret)
      .update('homefit-ai-trial:' + scope + ':' + value)
      .digest('hex')
  return {
    client: createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { 'x-homefit-server': secret } },
    }),
    subject: { p_browser: pseudonym('browser', browser), p_network: pseudonym('network', network) },
  }
}

async function trial(
  client: Pick<SupabaseClient, 'rpc'>,
  feature: GuestFeature,
  reserve: boolean,
  subject?: { p_browser: string; p_network: string }
) {
  const { data, error } = await client.rpc('hf_ai_trial', {
    p_feature: feature,
    p_reserve: reserve,
    ...subject,
  })
  const checked = trialResponse.safeParse(data)
  if (error || !checked.success) throw newFailure()
  return checked.data
}

export async function readGuestTrial(req: Request): Promise<Record<(typeof features)[number], boolean>> {
  const { client, subject } = await guestContext(req)
  const [photo, preview] = await Promise.all(
    features.map((feature) => trial(client, feature, false, subject))
  )
  return { recognition: photo.remaining > 0, generation: preview.remaining > 0 }
}

export async function guestAllowance(req: Request, feature: GuestFeature, reserve = false) {
  const { client, subject } = await guestContext(req)
  return trial(client, feature, reserve, subject)
}

export async function reserveGuestTrial(req: Request, feature: GuestFeature): Promise<boolean> {
  return (await guestAllowance(req, feature, true)).reserved
}

export async function readMemberTrial(
  client: Pick<SupabaseClient, 'rpc'>
): Promise<Record<(typeof features)[number], { remaining: number; dailyLimit: number }>> {
  const [photo, preview] = await Promise.all(features.map((feature) => trial(client, feature, false)))
  return {
    recognition: { remaining: photo.remaining, dailyLimit: photo.dailyLimit },
    generation: { remaining: preview.remaining, dailyLimit: preview.dailyLimit },
  }
}

export async function memberAllowance(
  client: Pick<SupabaseClient, 'rpc'>,
  feature: GuestFeature,
  reserve = false
) {
  return trial(client, feature, reserve)
}

export async function reserveMemberTrial(
  client: Pick<SupabaseClient, 'rpc'>,
  feature: GuestFeature
): Promise<boolean> {
  return (await trial(client, feature, true)).reserved
}
