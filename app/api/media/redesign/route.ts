import { boundedJson } from '@/lib/request-body'
import { checkRequest, failure, session, throttle } from '@/lib/server'
import { Problem, requireThat } from '@/lib/types'
import {
  authorizedRoomPhoto,
  editRoomPhoto,
  roomPreviewRequest,
  roomPreviewSettings,
} from '@/lib/room-preview'

export const maxDuration = 120

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
}

export async function POST(req: Request) {
  try {
    checkRequest(req, 4096)
    const input = roomPreviewRequest.parse(await boundedJson(req, 4096))
    const { s, client, me, demo, identity } = await session()
    const photo = authorizedRoomPhoto(s, me, demo, input)
    requireThat(client)
    const settings = roomPreviewSettings()
    requireThat(settings, 'Image previews are not enabled.', 503)
    throttle('redesign-' + identity, 2)
    const { data: image, error } = await client.storage.from('homefit').download(photo.path)
    if (error || !image || image.size > 3000000) throw new Problem('Photo unavailable.', 404)
    if (req.signal.aborted) throw new Problem('Preview canceled.', 400)
    const quota = await client.rpc('hf_reserve_room_preview')
    requireThat(!quota.error, 'Image previews are temporarily unavailable.', 503)
    requireThat(quota.data === true, 'The daily image preview limit has been reached.', 429)
    const output = await editRoomPhoto(settings, image, input.direction, req.signal)
    return new Response(new Uint8Array(output), {
      headers: { ...privateHeaders, 'Content-Type': 'image/webp' },
    })
  } catch (e) {
    const response = failure(e)
    for (const [key, value] of Object.entries(privateHeaders)) response.headers.set(key, value)
    return response
  }
}
