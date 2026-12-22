import sharp from 'sharp'
import { Problem, requireThat } from './types'
export async function cleanImage(file: File) {
  requireThat(
    file instanceof File && file.size > 0 && file.size <= 3000000,
    'Choose an image up to 3 MB.',
    400
  )
  const ext = file.name.split('.').pop()?.toLowerCase()
  const format = ext === 'jpg' ? 'jpeg' : ext
  requireThat(
    format && ['jpeg', 'png', 'webp'].includes(format) && file.type === 'image/' + format,
    'Use JPEG, PNG or WebP with the correct extension.',
    400
  )
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 24000000,
      failOn: 'error',
    })
    const info = await image.metadata()
    if (info.format !== format || (info.pages ?? 1) !== 1) throw Error()
    return await image
      .rotate()
      .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer()
  } catch {
    throw new Problem('Choose a valid, single-frame photo of at most 24 megapixels.')
  }
}
