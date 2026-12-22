import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { analyse, visionProvider } from '@/lib/ai'
import { editWithCloudflare } from '@/lib/cloudflare-room-image'
import { boundedJson } from '@/lib/request-body'
import { generateSampleImage, sampleGenerationSettings } from '@/lib/sample-generation'
import {
  readGuestTrial,
  readMemberTrial,
  reserveGuestTrial,
  reserveMemberTrial,
} from '@/lib/guest-quota'
import { checkRequest, failure, hosted, session } from '@/lib/server'
import { Problem, requireThat } from '@/lib/types'

const noStore = { 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin' }
const input = z.strictObject({
  feature: z.enum(['recognition', 'generation']),
  consent: z.literal(true),
  imageMode: z.enum(['generate', 'edit']).optional(),
})
const provider = () => (visionProvider() === 'gemini' ? 'Gemini' : null)

async function member() {
  try {
    const c = await session()
    if (c.demo) return null
    requireThat(c.me.role === 'customer' && c.client, 'A customer account is required.', 403)
    return c.client
  } catch (e) {
    if (e instanceof Problem && e.status === 401) return null
    throw e
  }
}

const props = () => ({
  recognition: hosted && !!provider(),
  generation: hosted && !!sampleGenerationSettings(),
})

function errorResponse(e: unknown) {
  const res = failure(e)
  for (const [key, value] of Object.entries(noStore)) res.headers.set(key, value)
  return res
}

export async function GET(req: Request) {
  try {
    const enabled = props()
    if (!enabled.recognition && !enabled.generation)
      return Response.json({ enabled, signedIn: false }, { headers: noStore })
    const client = await member()
    const quota = client ? await readMemberTrial(client) : await readGuestTrial(req)
    return Response.json({ enabled, signedIn: !!client, quota }, { headers: noStore })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function POST(req: Request) {
  try {
    checkRequest(req, 1024)
    const { feature, imageMode } = input.parse(await boundedJson(req, 1024))
    requireThat(!imageMode || feature === 'generation', 'Image mode requires the image trial.', 400)
    const enabled = props()
    requireThat(enabled[feature], 'This trial is not available right now.', 503)
    const client = await member()
    const sample =
      feature === 'recognition' || imageMode === 'edit'
        ? await readFile(join(process.cwd(), 'public', 'lounge.webp'))
        : null
    requireThat(!req.signal.aborted, 'Request canceled.', 400)
    const reserved = client
      ? await reserveMemberTrial(client, feature)
      : await reserveGuestTrial(req, feature)
    requireThat(
      reserved,
      client
        ? 'Today’s limit has been reached. Try again tomorrow (UTC).'
        : 'No guest tries are available. Sign in for more, or try again later if the shared daily limit has been reached.',
      429
    )
    if (feature === 'recognition' && sample) {
      const observations = await analyse(sample, { type: 'Living room' })
      return Response.json({ observations, provider: 'Gemini' }, { headers: noStore })
    }
    const settings = sampleGenerationSettings()
    requireThat(settings, 'Image generation is unavailable.', 503)
    const image =
      imageMode === 'edit' && sample
        ? await editWithCloudflare(
            { ...settings, provider: 'cloudflare' },
            sample,
            'Edit this existing living room. Keep the camera angle, sofa placement, doors, window and walls. Use a warm terracotta palette, pale oak and linen finishes. No people or text.',
            req.signal
          )
        : await generateSampleImage(settings, req.signal)
    return new Response(new Uint8Array(image), {
      headers: { ...noStore, 'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff' },
    })
  } catch (e) {
    return errorResponse(e)
  }
}
