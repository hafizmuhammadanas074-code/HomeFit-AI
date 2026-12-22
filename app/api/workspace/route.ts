import { boundedJson } from '@/lib/request-body'
import { act } from '@/lib/actions'
import { checkRequest, display, failure, session, throttle } from '@/lib/server'
import { requireThat } from '@/lib/types'
export async function GET() {
  try {
    return Response.json(display(await session()), { headers: { 'Cache-Control': 'private,no-store' } })
  } catch (e) {
    return failure(e)
  }
}
export async function POST(req: Request) {
  try {
    checkRequest(req)
    const body = await boundedJson(req)
    const c = await session()
    requireThat(c.me.id === body.actor, 'Your account changed. Refresh to continue.', 409)
    if (body.type === 'revise' || body.type === 'generate') throttle('ai-' + c.identity)
    const key = await act(c.s, c.me, body, c.demo)
    await c.commit()
    return Response.json({ state: display(c), key })
  } catch (e) {
    return failure(e)
  }
}
