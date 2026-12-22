import { z } from 'zod'
import { boundedJson } from '@/lib/request-body'
import { visionProvider } from '@/lib/ai'
import { checkRequest, session, failure } from '@/lib/server'
import { getPlan, requireThat, uuid } from '@/lib/types'
import { reserveMemberTrial } from '@/lib/guest-quota'
import { getDesignAdvice } from '@/lib/design-advice'

const request = z.strictObject({
  room: uuid,
  question: z.string().trim().min(3).max(240),
  consent: z.literal(true),
})
const headers = { 'Cache-Control': 'private, no-store' }

export async function POST(req: Request) {
  try {
    checkRequest(req, 2048)
    const input = request.parse(await boundedJson(req, 2048))
    const c = await session()
    requireThat(
      !c.demo && c.client && c.me.role === 'customer',
      'Sign in as a customer to ask Gemini.',
      403
    )
    const found = c.s.rooms.find((r) => r.id === input.room && r.owner === c.me.id)
    requireThat(found, 'Room not found.', 404)
    const key = process.env.VISION_API_KEY
    const model = process.env.VISION_MODEL
    requireThat(visionProvider() === 'gemini' && key && model, 'Gemini advice is not available.', 503)
    const plan = getPlan(c.s, found)
    const items =
      plan?.owner === c.me.id && plan.room === found.id ? plan.items.slice(0, 12).map((i) => i.name) : []
    requireThat(!req.signal.aborted, 'Request cancelled.', 400)
    requireThat(
      await reserveMemberTrial(c.client, 'recognition'),
      'The daily Gemini allowance is used. The built-in planner is still available.',
      429
    )
    const { type, style, length, width, unit } = found
    const advice = await getDesignAdvice(
      { key, model },
      { question: input.question, room: { type, style, length, width, unit }, items },
      req.signal
    )
    return Response.json(advice, { headers })
  } catch (e) {
    const response = failure(e)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }
}
