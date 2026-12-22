import sharp from 'sharp'
import { z } from 'zod'
import { boundedBytes } from './request-body'
import { Problem } from './types'

const model = '@cf/black-forest-labs/flux-1-schnell'
const prompt =
  'An editorial interior photograph of a modest contemporary Pakistani living room, linen sofa, oak shelving, warm natural daylight, indoor plant, ivory and terracotta accents. No people, text, logos or watermarks.'
const maxBytes = 2_500_000

export function sampleGenerationSettings(env: Record<string, string | undefined> = process.env) {
  const account = env.CLOUDFLARE_ACCOUNT_ID?.trim()
  const key = env.CLOUDFLARE_WORKERS_AI_TOKEN?.trim() || env.CLOUDFLARE_WORKER_AI_API?.trim()
  if (env.HOMEFIT_FREE_IMAGE_TRIAL !== '1' || !account || !/^[a-f0-9]{32}$/i.test(account) || !key)
    return null
  return { account, key }
}

export async function generateSampleImage(
  settings: NonNullable<ReturnType<typeof sampleGenerationSettings>>,
  signal: AbortSignal,
  description = prompt
) {
  try {
    const result = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${settings.account}/ai/run/${model}`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + settings.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: description, steps: 4 }),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]),
      }
    )
    if (!result.ok) {
      void result.body?.cancel().catch(() => {})
      throw Error()
    }
    const bytes = await boundedBytes(result, maxBytes)
    const type = result.headers.get('content-type') ?? ''
    const raw = /^image\/(jpeg|png|webp)(;|$)/i.test(type)
      ? Buffer.from(bytes)
      : Buffer.from(
          z
            .object({
              result: z.object({ image: z.base64().max(maxBytes) }),
              success: z.literal(true),
            })
            .parse(JSON.parse(new TextDecoder().decode(bytes))).result.image,
          'base64'
        )
    const image = sharp(raw, { limitInputPixels: 4_000_000, failOn: 'error' })
    const info = await image.metadata()
    if (!info.format || !['jpeg', 'png', 'webp'].includes(info.format) || (info.pages ?? 1) !== 1)
      throw Error()
    return await image.resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).webp().toBuffer()
  } catch {
    throw new Problem('Image generation is temporarily unavailable.', 502)
  }
}
