import { boundedMultipart } from '@/lib/request-body'
import { checkRequest, Context, display, failure, session, throttle } from '@/lib/server'
import { get, id, Media, now, Problem, requireThat } from '@/lib/types'
import { assigned, history } from '@/lib/actions'
import { cleanImage } from '@/lib/photos'
import { analyse, visionProvider } from '@/lib/ai'
import { reserveMemberTrial } from '@/lib/guest-quota'
async function image(c: Context, m: Media) {
  if (!c.client) return Buffer.from(m.path, 'base64')
  const { data, error } = await c.client.storage.from('homefit').download(m.path)
  if (error || !data) throw new Problem('Photo unavailable.', 404)
  return Buffer.from(await data.arrayBuffer())
}
export async function GET(req: Request) {
  try {
    const c = await session()
    const media = get(display(c).db.media, new URL(req.url).searchParams.get('id'))
    return new Response(new Uint8Array(await image(c, media)), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, no-store',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    })
  } catch (e) {
    return failure(e)
  }
}
export async function POST(req: Request) {
  try {
    checkRequest(req, 3100000)
    const c = await session(),
      { s, me, client } = c
    throttle('photos-' + c.identity, 8)
    const data = await boundedMultipart(req, 3100000),
      key = data.get('key'),
      type = data.get('kind')
    requireThat(me.id === data.get('actor'))
    if (type === 'Analyse') {
      requireThat(!c.demo && me.role === 'customer')
      requireThat(data.get('consent') === '1', 'Confirm before sending a room photo for analysis.', 400)
      const m = get(s.media, key)
      requireThat(m.owner === me.id && m.kind === 'Room')
      const r = get(s.rooms, m.room)
      requireThat(r.owner === me.id)
      requireThat(client && visionProvider(), 'Vision is not configured.', 503)
      const bytes = await image(c, m)
      requireThat(
        await reserveMemberTrial(client, 'recognition'),
        'Today’s photo analysis limit has been reached.',
        429
      )
      r.analysis = await analyse(bytes, r)
    } else {
      const m: Media = { id: id(), owner: me.id, at: now(), kind: 'Room', path: '' }
      if (type === 'Room') {
        const r = get(s.rooms, key)
        requireThat(me.role === 'customer' && r.owner === me.id)
        m.room = r.id
      } else {
        const j = get(s.jobs, key)
        if (type === 'Receipt') {
          requireThat(
            j.owner === me.id && me.role === 'customer' && s.payments.some((p) => p.job === j.id)
          )
          m.kind = 'Receipt'
        } else {
          requireThat(
            type === 'Progress' && assigned(me, j) && ['In progress', 'Completed'].includes(j.status)
          )
          m.kind = 'Progress'
          history(s, me, j, 'Progress photo added.')
        }
        m.job = j.id
      }
      const bytes = await cleanImage(data.get('file') as File)
      if (client) {
        m.path = me.id + '/' + m.id + '.webp'
        const { error } = await client.storage
          .from('homefit')
          .upload(m.path, bytes, { contentType: 'image/webp', upsert: false })
        if (error) throw new Problem('Upload failed. Verify your private Storage configuration.')
      } else m.path = bytes.toString('base64')
      s.media.push(m)
    }
    await c.commit()
    return Response.json({ state: display(c) })
  } catch (e) {
    return failure(e)
  }
}
