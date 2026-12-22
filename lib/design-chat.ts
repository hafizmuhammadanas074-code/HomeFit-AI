import { z } from 'zod'
import { boundedBytes } from './request-body'
import { Problem } from './types'
import { helpAreas, helpAreaNames, type HelpArea } from './help-pages'

export const chatRequest = z.strictObject({
  consent: z.literal(true),
  area: z.enum(helpAreas).optional(),
  messages: z
    .array(
      z.strictObject({
        role: z.enum(['user', 'model']),
        text: z.string().trim().min(1).max(1400),
      })
    )
    .min(1)
    .max(9)
    .refine(
      (messages) =>
        messages.length % 2 === 1 &&
        messages.every((message, i) => message.role === (i % 2 === 0 ? 'user' : 'model')) &&
        messages.every((message) => message.role !== 'user' || message.text.length <= 700),
      'Send an alternating conversation ending with your question.'
    ),
})
export type ChatMessage = z.infer<typeof chatRequest>['messages'][number]

const instruction = [
  'You are HomeFit Help. Answer general questions as well as questions about the website, room layouts, furniture, storage, colours, finishes and lighting. Prioritise the user’s actual question over the current page.',
  'Reply in the language and writing system of the latest user message. If it is in English, reply in English even if earlier turns use another language. Do not translate unless asked.',
  'Give up to three specific suggestions in plain text without markdown. Stay below 900 characters.',
  'For the visitor’s room or project, use only details they share. Never claim to have seen photos, measured a room, checked stock or made changes to the website.',
  'If one missing detail matters, ask one short follow-up question. Use the stated budget without inventing current prices.',
  'Do not advise on structural, gas or electrical work or treat a suggestion as a safety guarantee. Do not ask for an address or contact details.',
  'Do not claim to see the visitor’s account, photos, session or saved projects. You cannot execute actions or check live inventory or prices.',
  'HomeFit has Image Generation (/image-generation, use a room photo to edit or leave it blank to generate, choose furniture), Photo Studio (/photo-studio, colour and brightness analysis stays on the visitor’s device; bundled sample observations are optional), Project Workspace (/workspace, free account to save), Compare Plans (/compare-plans) and Renovation Estimator (/renovation).',
  'If asked about quotas, point to the image page’s live counter. For medical, legal, financial or safety questions, give general information only and state important uncertainty.',
  'Never ask for passwords, API keys, payment details or private files. Do not give instructions for harming people or wrongdoing.',
].join(' ')

export async function getChatReply(
  config: { key: string; model: string },
  messages: ChatMessage[],
  signal?: AbortSignal,
  transport = fetch,
  area?: HelpArea
) {
  try {
    const timeout = AbortSignal.timeout(20_000)
    const response = await transport(
      'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(config.model) +
        ':generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.key },
        redirect: 'error',
        cache: 'no-store',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              { text: instruction + (area ? '\nCurrent page: ' + helpAreaNames[area] + '.' : '') },
            ],
          },
          contents: messages.map(({ role, text }) => ({ role, parts: [{ text }] })),
          generationConfig: { maxOutputTokens: 1200 },
        }),
      }
    )
    if (!response.ok) {
      void response.body?.cancel().catch(() => {})
      if (response.status === 429)
        throw new Problem('Gemini is at capacity right now. Keep your draft and try again later.', 429)
      throw Error()
    }
    const data = JSON.parse(new TextDecoder().decode(await boundedBytes(response, 80_000)))
    const parts = z
      .array(
        z.object({
          text: z.string().max(6000).optional(),
          thought: z.boolean().optional(),
        })
      )
      .max(12)
      .parse(data?.candidates?.[0]?.content?.parts)
    const text = parts
      .filter((part) => !part.thought)
      .map((part) => part.text ?? '')
      .join('')
      .trim()
    if (!text) throw Error()
    return text.length > 1100 ? text.slice(0, 1099).replace(/[\uD800-\uDBFF]$/, '') + '…' : text
  } catch (e) {
    if (e instanceof Problem && e.status === 429) throw e
    throw new Problem('Chat could not reply. Your draft is still here; try again in a moment.', 502)
  }
}
