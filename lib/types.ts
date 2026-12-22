import { z } from 'zod'
export const roles = ['customer', 'worker', 'admin'] as const
export type Role = (typeof roles)[number]
export const roomTypes = [
  'Living room',
  'Bedroom',
  'Kitchen',
  'Study',
  'Dining room',
  'Bathroom',
  'Balcony',
] as const
export const styles = [
  'Modern',
  'Minimalist',
  'Scandinavian',
  'Traditional',
  'Industrial',
  'Contemporary',
] as const
export const needs = [
  'Extra storage',
  'Easy cleaning',
  'Pet friendly',
  'Child friendly',
  'Durability',
  'Accessibility',
  'More daylight',
]
export const uuid = z.uuid()
export const note = z.string().trim().max(1300)
export const label = z.string().trim().min(1).max(100)
const money = z.number().int().min(0).max(1000000000)
export const personInput = z.object({
  name: label,
  city: label,
  contact: note,
  household: z.number().int().min(1).max(50),
  preferences: note,
  language: label,
  skills: note,
  experience: note,
  availability: note,
  rate: note,
})
export type Person = z.infer<typeof personInput> & {
  id: string
  role: Role
  email: string
  approval: 'Pending' | 'Approved' | 'Rejected'
  active: boolean
}
export const projectInput = z.object({
  name: label,
  property: label,
  city: label,
  budget: money.positive(),
  scope: label,
  timeline: label,
  urgency: label,
})
export type Project = z.infer<typeof projectInput> & { id: string; owner: string }
export const roomInput = z
  .object({
    type: z.enum(roomTypes),
    unit: z.enum(['m', 'ft']),
    length: z.number().positive(),
    width: z.number().positive(),
    height: z.number().positive().nullable(),
    condition: note,
    use: note,
    style: z.enum(styles),
    colours: note,
    materials: note,
    keep: note,
    remove: note,
    needs: z.array(label).max(12),
    brief: note,
    budget: money.positive().nullable(),
  })
  .superRefine((v, c) => {
    for (const k of ['length', 'width', 'height'] as const) {
      if (v[k] === null) continue
      const n = v[k] * (v.unit === 'ft' ? 0.3048 : 1)
      if (n < 0.5 || n > 40)
        c.addIssue({
          code: 'custom',
          path: [k],
          message: 'Measurements must be between 0.5 and 40 metres or their equivalent in feet.',
        })
    }
  })
export type Room = z.infer<typeof roomInput> & {
  id: string
  project: string
  owner: string
  selected?: string
  analysis?: string
}
export const productInput = z.object({
  name: label,
  category: label,
  price: money.positive().max(10000000),
  w: z.number().positive().max(2000),
  d: z.number().positive().max(2000),
  material: label,
  colour: label,
  styles: z.array(label).min(1).max(10),
  rooms: z.array(z.enum(roomTypes)).min(1),
  tags: note,
  care: label,
  vendor: label,
  stock: z.boolean(),
  image: z.number().int().min(-1).max(15),
  unit: label,
})
export type Product = z.infer<typeof productInput> & { id: string }
export type Service = { id: string; name: string; rate: number }
export const tiers = ['Budget-Friendly', 'Balanced', 'Premium'] as const
export const featureSchema = z.object({
  style: label,
  colours: note,
  materials: note,
  needs: z.array(label),
  remove: note,
  keep: note,
  goal: note,
  bright: z.boolean(),
  target: money,
  area: z.number().positive(),
  dimensions: label,
})
export type Brief = z.infer<typeof featureSchema>
const task = z.object({
  title: label,
  detail: note,
  materials: note,
  service: label,
  days: z.number().int().positive(),
  labour: money,
  after: z.string().max(120),
})
export const proposalSchema = z.object({
  id: uuid,
  room: uuid,
  owner: uuid,
  parent: uuid.optional(),
  at: z.string(),
  tier: z.enum(tiers),
  brief: featureSchema,
  summary: note,
  palette: z.array(z.string().regex(/^#[a-fA-F0-9]{6}$/)).length(5),
  layout: note,
  items: z.array(
    z.object({
      product: uuid,
      name: label,
      category: label,
      reason: note,
      unit: label,
      qty: z.number().positive().int(),
      price: money,
      material: label,
    })
  ),
  cost: z.object({
    products: money,
    materials: money,
    labour: money,
    service: money,
    delivery: money,
    contingency: money,
    total: money,
  }),
  tasks: z.array(task),
  reasons: z.array(note),
  tradeoffs: z.array(note),
  assumptions: z.array(note),
  change: note,
  source: label,
})
export type Plan = z.infer<typeof proposalSchema>
export type Chat = {
  id: string
  owner: string
  room: string
  plan: string
  question: string
  answer: string
  at: string
}
export type PickItem = {
  id: string
  owner: string
  room: string
  product: string
  kind: 'Saved' | 'List' | 'Cart'
  qty: number
}
export const statuses = [
  'Requested',
  'Assigned',
  'Reviewed',
  'Quoted',
  'Accepted',
  'Scheduled',
  'In progress',
  'Completed',
  'Cancelled',
] as const
export type Status = (typeof statuses)[number]
export type Job = {
  id: string
  owner: string
  room: string
  worker: string | null
  service: string
  context: string
  notes: string
  when: string
  budget: number
  items: { name: string; qty: number; price: number }[]
  share?: string
  status: Status
  at: string
}
export type Quote = {
  id: string
  job: string
  worker: string
  scope: string
  materials: number
  labour: number
  days: number
  at: string
}
export type Update = { id: string; job: string; body: string; status: Status; at: string; by: string }
export type Payment = {
  id: string
  job: string
  method: string
  amount: number
  status: 'Submitted' | 'Confirmed' | 'Rejected'
  at: string
}
export type Media = {
  id: string
  owner: string
  room?: string
  job?: string
  kind: 'Room' | 'Progress' | 'Receipt'
  path: string
  at: string
}
export type State = {
  profiles: Person[]
  products: Product[]
  services: Service[]
  projects: Project[]
  rooms: Room[]
  proposals: Plan[]
  messages: Chat[]
  picks: PickItem[]
  tasks: { id: string; plan: string; owner: string; index: number; done: boolean }[]
  jobs: Job[]
  quotes: Quote[]
  updates: Update[]
  payments: Payment[]
  media: Media[]
  notifications: { id: string; owner: string; body: string; at: string; read: boolean }[]
  tickets: { id: string; owner: string; body: string; at: string; reply: string }[]
}
export type Table = keyof State
export const tables: Table[] = [
  'profiles',
  'products',
  'services',
  'projects',
  'rooms',
  'proposals',
  'messages',
  'picks',
  'tasks',
  'jobs',
  'quotes',
  'updates',
  'payments',
  'media',
  'notifications',
  'tickets',
]
export const blank = () => Object.fromEntries(tables.map((t) => [t, []])) as unknown as State
export type Match = { id: string; score: number; reason: string; eligible: boolean }
export type View = {
  me: Person
  db: State
  demo: boolean
  ranking: Record<string, Match[]>
  ml: boolean
  groq: boolean
  vision: boolean
  redesign?: boolean
  redesignProvider?: 'Cloudflare' | 'OpenAI'
  visionProvider?: 'groq' | 'gemini' | null
}
export const pkr = (amount: number) => 'PKR ' + Math.round(amount).toLocaleString('en-US')
export const id = () => crypto.randomUUID()
export const now = () => new Date().toISOString()
export const dateText = (s: string) =>
  new Date(s).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Karachi',
  })
export const getPlan = (s: State, r: Room) => s.proposals.find((p) => p.id === r.selected)
export function remaining(s: State, p: Project, except?: string) {
  return (
    p.budget -
    s.rooms
      .filter((r) => r.project === p.id && r.id !== except)
      .reduce((a, r) => a + (getPlan(s, r)?.cost.total ?? r.budget ?? 0), 0)
  )
}
export function allowance(s: State, p: Project, r: Room) {
  return Math.max(0, Math.min(remaining(s, p, r.id), r.budget ?? p.budget))
}
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message)
  }
}
export function requireThat(value: unknown, message = 'Access denied.', status = 403): asserts value {
  if (!value) throw new Problem(message, status)
}
export const get = <T extends { id: string }>(a: T[], k: unknown) => {
  const row = a.find((x) => x.id === k)
  requireThat(row, 'Record unavailable.', 404)
  return row
}
