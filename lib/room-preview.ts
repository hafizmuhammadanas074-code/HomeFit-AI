import { z } from 'zod'
import { boundedBytes } from './request-body'
import { cleanImage } from './photos'
import { editWithCloudflare, type CloudflareEditSettings } from './cloudflare-room-image'
import { sampleGenerationSettings } from './sample-generation'
import { Problem, requireThat, uuid } from './types'
import type { Person, State } from './types'

export const roomPreviewRequest = z
  .object({
    actor: uuid,
    room: uuid,
    photo: uuid,
    consent: z.literal(true, { error: 'Permission to send this photo is required.' }),
    direction: z.string().trim().max(400).optional(),
  })
  .strict()

type PreviewRequest = z.infer<typeof roomPreviewRequest>
type ImageSettings =
  CloudflareEditSettings | { key: string; model: 'gpt-image-2.6-flare' | 'gpt-image-2' }

type PreviewEnvironment = Record<string, string | undefined>

export function roomPreviewSettings(env: PreviewEnvironment = process.env): ImageSettings | null {
  const cloudflare = sampleGenerationSettings(env)
  if (cloudflare) return { ...cloudflare, provider: 'cloudflare' }
  if (env.HOMEFIT_FREE_IMAGE_TRIAL === '1') return null
  const key = env.OPENAI_IMAGE_API_KEY?.trim()
  const model = env.OPENAI_IMAGE_MODEL?.trim() || 'gpt-image-2.6-flare'
  if (
    env.HOMEFIT_IMAGE_PREVIEWS !== '1' ||
    !key ||
    (model !== 'gpt-image-2.6-flare' && model !== 'gpt-image-2')
  )
    return null
  return { key, model }
}

export function authorizedRoomPhoto(
  state: Pick<State, 'rooms' | 'media'>,
  person: Pick<Person, 'id' | 'role' | 'active'>,
  demo: boolean,
  input: PreviewRequest
) {
  requireThat(!demo && person.active && person.role === 'customer' && input.actor === person.id)
  const room = state.rooms.find((r) => r.id === input.room && r.owner === person.id)
  const photo = state.media.find(
    (m) =>
      m.id === input.photo &&
      m.kind === 'Room' &&
      m.owner === person.id &&
      m.room === room?.id &&
      m.path === person.id + '/' + m.id + '.webp'
  )
  requireThat(room && photo, 'Room photo not found.', 404)
  return photo
}

const imageLimit = 3000000

export async function editRoomPhoto(
  settings: ImageSettings,
  source: Blob,
  direction?: string,
  signal?: AbortSignal,
  transport = fetch
) {
  // Revalidate and normalize the stored pixels. Strip metadata before sending to the provider.
  const sourceImage = await cleanImage(new File([source], 'room.webp', { type: 'image/webp' }))
  const prompt = [
    'Create an illustrative interior-design preview of the actual room in this photo.',
    'Keep the camera angle, walls, ceiling, windows, doors and room geometry. Change only furnishings, finishes and decor.',
    'Do not include people, faces, text or identifying details. This is visual inspiration, not construction guidance.',
    direction ? 'Styling preference: ' + JSON.stringify(direction) : 'Use a practical, cohesive style.',
  ].join(' ')
  if ('provider' in settings) return editWithCloudflare(settings, sourceImage, prompt, signal, transport)
  const form = new FormData()
  form.append('model', settings.model)
  form.append('image', new File([new Uint8Array(sourceImage)], 'room.webp', { type: 'image/webp' }))
  form.append('prompt', prompt)
  form.append('size', '1024x1024')
  form.append('quality', 'low')
  form.append('output_format', 'webp')
  form.append('n', '1')
  try {
    const timeout = AbortSignal.timeout(90000)
    const res = await transport('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + settings.key },
      body: form,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      redirect: 'error',
      cache: 'no-store',
    })
    if (!res.ok) {
      void res.body?.cancel().catch(() => {})
      // Do not relay provider errors or retry a billable request.
      throw new Error()
    }
    const bytes = await boundedBytes(res, 4050000)
    const payload: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    const result = z
      .object({ data: z.array(z.object({ b64_json: z.string().min(4).max(4000000) })).length(1) })
      .parse(payload)
    const encoded = result.data[0].b64_json
    if (encoded.length % 4 !== 0 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded)) throw new Error()
    const decoded = Buffer.from(encoded, 'base64')
    if (decoded.byteLength > imageLimit) throw new Error()
    return await cleanImage(new File([new Uint8Array(decoded)], 'preview.webp', { type: 'image/webp' }))
  } catch {
    throw new Problem('The image provider could not create a preview. Your original is unchanged.', 502)
  }
}
