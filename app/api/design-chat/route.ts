import { visionProvider } from '@/lib/ai'
import { chatRequest, getChatReply } from '@/lib/design-chat'
import { guestAllowance } from '@/lib/guest-quota'
import { boundedJson } from '@/lib/request-body'
import { checkRequest, failure } from '@/lib/server'
import { requireThat } from '@/lib/types'

export const maxDuration = 30
const limit = 26_000
const headers = { 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin' }
const config = () => {
  const key = process.env.VISION_API_KEY
  const model = process.env.VISION_MODEL
  return visionProvider() === 'gemini' && key && model ? { key, model } : null
}

function safeError(e: unknown) {
  const response = failure(e)
  for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
  return response
}

export async function GET(req: Request) {
  try {
    if (!config()) return Response.json({ ready: false, remaining: 0 }, { headers })
    const { remaining } = await guestAllowance(req, 'chat')
    return Response.json({ ready: true, remaining }, { headers })
  } catch (e) {
    return safeError(e)
  }
}

export async function POST(req: Request) {
  try {
    checkRequest(req, limit)
    const input = chatRequest.parse(await boundedJson(req, limit))
    const provider = config()
    requireThat(provider, 'Chat is temporarily unavailable.', 503)
    requireThat(!req.signal.aborted, 'Request was cancelled.', 400)
    const { remaining, reserved } = await guestAllowance(req, 'chat', true)
    if (!reserved)
      return Response.json(
        {
          error: 'No free chat replies are left right now. Limits reset at 00:00 UTC.',
          remaining: 0,
        },
        { headers, status: 429 }
      )
    const text = await getChatReply(provider, input.messages, req.signal, fetch, input.area)
    return Response.json({ text, remaining }, { headers })
  } catch (e) {
    return safeError(e)
  }
}
