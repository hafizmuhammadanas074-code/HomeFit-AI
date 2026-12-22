import sharp from 'sharp'
import { z } from 'zod'
import { boundedBytes } from './request-body'
import { Problem } from './types'
import { sampleGenerationSettings } from './sample-generation'

export type CloudflareEditSettings = NonNullable<ReturnType<typeof sampleGenerationSettings>> & {
  provider: 'cloudflare'
}

export async function editWithCloudflare(
  settings: CloudflareEditSettings,
  source: Buffer,
  prompt: string,
  signal?: AbortSignal,
  transport = fetch
) {
  const model = '@cf/black-forest-labs/flux-2-klein-4b'
  try {
    // The provider requires the uploaded reference to be smaller than 512×512.
    // Sharp re-encodes the image without its original metadata.
    const { data, info } = await sharp(source, { limitInputPixels: 4_000_000, failOn: 'error' })
      .resize(504, 504, { fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer({ resolveWithObject: true })
    const form = new FormData()
    form.set('input_image_0', new File([new Uint8Array(data)], 'room.png', { type: 'image/png' }))
    form.set('prompt', prompt)
    const landscape = info.width / info.height > 1.12
    const portrait = info.height / info.width > 1.12
    form.set('width', portrait ? '384' : '512')
    form.set('height', landscape ? '384' : '512')
    const timeout = AbortSignal.timeout(45_000)
    const res = await transport(
      `https://api.cloudflare.com/client/v4/accounts/${settings.account}/ai/run/${model}`,
      {
        method: 'POST',
        body: form,
        headers: { Authorization: 'Bearer ' + settings.key },
        redirect: 'error',
        cache: 'no-store',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      }
    )
    if (!res.ok) {
      void res.body?.cancel().catch(() => {})
      throw Error('Image service refused the request')
    }
    const bytes = await boundedBytes(res, 3_000_000)
    const mime = res.headers.get('content-type') ?? ''
    const binary = /^image\/(jpeg|png|webp)(;|$)/i.test(mime)
      ? Buffer.from(bytes)
      : Buffer.from(
          z
            .object({
              success: z.literal(true),
              result: z.object({ image: z.base64().max(2_900_000).min(4) }),
            })
            .parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))).result.image,
          'base64'
        )
    const image = sharp(binary, { limitInputPixels: 2_000_000, failOn: 'error' })
    const meta = await image.metadata()
    if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages ?? 1) !== 1)
      throw Error('Invalid preview')
    return await image
      .rotate()
      .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
      .webp()
      .toBuffer()
  } catch {
    throw new Problem('The image provider could not create a preview. Your original is unchanged.', 502)
  }
}
