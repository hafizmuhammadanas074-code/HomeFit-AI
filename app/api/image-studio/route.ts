import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { boundedMultipart } from '@/lib/request-body'
import { generateSampleImage, sampleGenerationSettings } from '@/lib/sample-generation'
import { editWithCloudflare } from '@/lib/cloudflare-room-image'
import {
  maxStudioProducts,
  ownedImageRooms,
  productImagePrompt,
  sampleImageRoom,
  studioProducts,
  withStudioProducts,
} from '@/lib/image-studio-plan'
import { imageLimitMessage } from '@/lib/image-limit-message'
import { products } from '@/lib/catalog'
import { cleanImage } from '@/lib/photos'
import { guestAllowance, memberAllowance } from '@/lib/guest-quota'
import { checkRequest, failure, hosted, session } from '@/lib/server'
import { Problem, requireThat, uuid } from '@/lib/types'

export const maxDuration = 75
const headers = { 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin' }
const maxBytes = 3_100_000
const settings = () => (hosted ? sampleGenerationSettings() : null)
const publicProducts = studioProducts(products)
const formFields = z.strictObject({
  room: z.union([z.literal('sample'), uuid]),
  samplePhoto: z.literal('1').optional(),
  consent: z.literal('1'),
  products: z.string().max(450).optional(),
})

async function customer() {
  try {
    const c = await session()
    return !c.demo && c.me.role === 'customer' && c.client
      ? {
          rooms: ownedImageRooms(c.s, c.me.id),
          products: studioProducts(c.s.products),
          client: c.client,
        }
      : null
  } catch (e) {
    if (e instanceof Problem && e.status === 401) return null
    throw e
  }
}

function safeError(e: unknown) {
  const res = failure(e)
  for (const [key, val] of Object.entries(headers)) res.headers.set(key, val)
  return res
}

export async function GET(req: Request) {
  try {
    if (!settings())
      return Response.json(
        {
          ready: false,
          member: false,
          remaining: 0,
          rooms: [],
          sample: sampleImageRoom,
          products: publicProducts,
        },
        { headers }
      )
    const c = await customer()
    const allowance = c
      ? await memberAllowance(c.client, 'generation')
      : await guestAllowance(req, 'generation')
    const { limitReason, dailyLimit } = allowance
    return Response.json(
      {
        ready: true,
        member: !!c,
        remaining: allowance.remaining,
        limitReason,
        dailyLimit,
        rooms: c?.rooms ?? [],
        sample: sampleImageRoom,
        products: c?.products ?? publicProducts,
      },
      { headers }
    )
  } catch (e) {
    return safeError(e)
  }
}

export async function POST(req: Request) {
  try {
    checkRequest(req, maxBytes)
    const config = settings()
    requireThat(config, 'Image Generation is not connected yet.', 503)
    const c = await customer()
    const data = await boundedMultipart(req, maxBytes)
    const fields: Record<string, FormDataEntryValue> = Object.create(null)
    for (const [key, value] of data) {
      requireThat(
        !(key in fields) && ['room', 'samplePhoto', 'consent', 'photo', 'products'].includes(key),
        'Invalid image request.',
        400
      )
      fields[key] = value
    }
    const { photo, ...rest } = fields
    const input = formFields.parse(rest)
    requireThat(photo === undefined || photo instanceof File, 'Choose a valid photo.', 400)
    requireThat(!(photo && input.samplePhoto), 'Choose only one photo.', 400)
    const room = input.room === 'sample' ? sampleImageRoom : c?.rooms.find((x) => x.id === input.room)
    requireThat(room, 'That room’s selected plan is unavailable.', 404)
    const ids = input.products
      ? z.array(uuid).max(maxStudioProducts).parse(input.products.split(','))
      : []
    const composed = withStudioProducts(room, c?.products ?? publicProducts, ids)
    requireThat(composed, 'A selected product is no longer available. Refresh the catalogue.', 400)
    if (photo && !c) {
      const availability = await guestAllowance(req, 'generation')
      requireThat(availability.remaining > 0, imageLimitMessage(availability.limitReason), 429)
    }

    const source =
      photo instanceof File
        ? await cleanImage(photo)
        : input.samplePhoto
          ? await readFile(join(process.cwd(), 'public', 'lounge.webp'))
          : null
    requireThat(!req.signal.aborted, 'Request canceled.', 400)
    if (c) {
      const reservation = await memberAllowance(c.client, 'generation', true)
      requireThat(
        reservation.reserved,
        reservation.limitReason === 'site'
          ? imageLimitMessage('site')
          : 'No image tries are left today.',
        429
      )
    } else {
      const reservation = await guestAllowance(req, 'generation', true)
      requireThat(reservation.reserved, imageLimitMessage(reservation.limitReason), 429)
    }
    const description = productImagePrompt(composed, !!source)
    const result = source
      ? await editWithCloudflare({ ...config, provider: 'cloudflare' }, source, description, req.signal)
      : await generateSampleImage(config, req.signal, description)
    return new Response(new Uint8Array(result), {
      headers: { ...headers, 'Content-Type': 'image/webp' },
    })
  } catch (e) {
    return safeError(e)
  }
}
