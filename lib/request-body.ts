import { Problem } from './types'

export async function boundedBytes(req: Pick<Request, 'body'>, limit: number) {
  if (!req.body) throw new Problem('Request body is missing.', 400)
  const reader = req.body.getReader()
  const pieces: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        void reader.cancel().catch(() => {})
        throw new Problem('File or request too large.', 413)
      }
      pieces.push(value)
    }
    const result = new Uint8Array(size)
    let offset = 0
    for (const part of pieces) {
      result.set(part, offset)
      offset += part.byteLength
    }
    return result
  } finally {
    reader.releaseLock()
  }
}

export async function boundedJson(req: Request, limit = 60000): Promise<Record<string, unknown>> {
  const type = req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
  if (type !== 'application/json') throw new Problem('Use an application/json request.', 415)
  const bytes = await boundedBytes(req, limit)
  try {
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error()
    return value as Record<string, unknown>
  } catch {
    throw new Problem('Invalid JSON request.', 400)
  }
}

export async function boundedMultipart(req: Request, limit: number) {
  const type = req.headers.get('content-type') ?? ''
  if (!/^multipart\/form-data\s*;/i.test(type))
    throw new Problem('Use a multipart/form-data request.', 415)
  const bytes = await boundedBytes(req, limit)
  try {
    return await new Response(bytes, { headers: { 'content-type': type } }).formData()
  } catch {
    throw new Problem('Invalid photo upload request.', 400)
  }
}
