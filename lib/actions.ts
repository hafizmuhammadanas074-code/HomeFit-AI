import { z } from 'zod'
import { propose, visionProvider } from './ai'
import { rank, extract, modelEnabled } from './planner'
import {
  allowance,
  blank,
  get,
  getPlan,
  id,
  Job,
  label,
  note,
  now,
  Person,
  personInput,
  pkr,
  Plan,
  Problem,
  productInput,
  projectInput,
  requireThat,
  roomInput,
  State,
  Status,
  statuses,
  uuid,
  View,
} from './types'
export function profile(key: string, name: string, email: string, worker = false): Person {
  return {
    id: key,
    name,
    email,
    role: worker ? 'worker' : 'customer',
    approval: worker ? 'Pending' : 'Approved',
    city: '',
    household: 1,
    language: 'English',
    contact: '',
    preferences: '',
    experience: '',
    availability: '',
    rate: '',
    skills: '',
    active: true,
  }
}
export const assigned = (me: Person, j: Job) =>
  me.role === 'worker' && me.approval === 'Approved' && j.worker === me.id
export function visible(s: State, me: Person) {
  const mine = (x: { owner: string }) => x.owner === me.id
  const customer = me.role === 'customer',
    admin = me.role === 'admin'
  const jobs = s.jobs.filter((j) => admin || (customer && mine(j)) || assigned(me, j))
  const related = (r: { job: string }) => jobs.some((j) => j.id === r.job)
  const profiles = s.profiles.filter((p) => admin || p.id === me.id)
  return {
    ...blank(),
    profiles,
    products: s.products,
    services: s.services,
    jobs,
    projects: admin ? s.projects : customer ? s.projects.filter(mine) : [],
    rooms: admin ? s.rooms : customer ? s.rooms.filter(mine) : [],
    proposals: customer ? s.proposals.filter(mine) : [],
    messages: customer ? s.messages.filter(mine) : [],
    picks: customer ? s.picks.filter(mine) : [],
    tasks: admin ? s.tasks : customer ? s.tasks.filter(mine) : [],
    quotes: s.quotes.filter((q) => related(q) && (me.role !== 'worker' || q.worker === me.id)),
    updates: s.updates.filter(related),
    payments: s.payments.filter(related),
    media: s.media.filter((m) =>
      m.kind === 'Receipt'
        ? admin || mine(m)
        : m.kind === 'Room'
          ? (customer && mine(m)) || jobs.some((j) => j.share === m.id && assigned(me, j))
          : m.job && related({ job: m.job })
    ),
    notifications: s.notifications.filter(mine),
    tickets: admin ? s.tickets : s.tickets.filter(mine),
  } satisfies State
}
export function view(s: State, me: Person, demo: boolean): View {
  requireThat(me.active, 'This profile has been suspended.')
  const db = visible(s, me)
  const ranking: View['ranking'] = {}
  if (me.role === 'customer')
    for (const r of db.rooms) {
      const b = getPlan(db, r)?.brief ?? extract(db, me, r)
      ranking[r.id] = rank(db, r, {
        ...b,
        target: Math.min(b.target, allowance(db, get(db.projects, r.project), r)),
      })
    }
  return {
    me,
    demo,
    db,
    ranking,
    ml: modelEnabled(),
    groq: !demo && !!process.env.GROQ_API_KEY,
    vision: !demo && me.role === 'customer' && !!visionProvider(),
    visionProvider: !demo && me.role === 'customer' ? visionProvider() : null,
  }
}
function notify(s: State, owner: string, body: string) {
  s.notifications.push({ id: id(), owner, body, at: now(), read: false })
}
export function history(s: State, me: Person, j: Job, body: string) {
  s.updates.push({ id: id(), job: j.id, body, status: j.status, by: me.name, at: now() })
  for (const target of [j.owner, j.worker])
    if (target && target !== me.id) notify(s, target, j.service + ' · ' + body)
}
export function savePlans(s: State, plans: Plan[]) {
  for (const plan of plans) {
    s.proposals.push(plan)
    plan.tasks.forEach((_, index) =>
      s.tasks.push({ id: id(), owner: plan.owner, plan: plan.id, index, done: false })
    )
  }
}
const amount = z.number().int().min(0).max(100000000)
const input = z.object({ type: label }).catchall(z.unknown())
export async function act(s: State, me: Person, raw: unknown, demo: boolean) {
  const a = input.parse(raw),
    owner = me.id,
    admin = me.role === 'admin',
    customer = me.role === 'customer'
  requireThat(me.active)
  const mine = <T extends { owner: string }>(x: T) => {
    requireThat(customer && x.owner === owner)
    return x
  }
  const r = () => mine(get(s.rooms, a.room))
  const job = () => {
    const j = get(s.jobs, a.job)
    requireThat(admin || (customer && j.owner === owner) || assigned(me, j))
    return j
  }
  switch (a.type) {
    case 'profile':
      Object.assign(me, personInput.parse(a.data))
      break
    case 'create':
    case 'room': {
      requireThat(customer)
      const project =
        a.type === 'create'
          ? { ...projectInput.parse(a.project), id: id(), owner }
          : mine(get(s.projects, a.project))
      if (a.type === 'create') s.projects.push(project)
      const room = { ...roomInput.parse(a.data), id: id(), owner, project: project.id }
      s.rooms.push(room)
      return room.id
    }
    case 'budget': {
      const room = r(),
        project = mine(get(s.projects, room.project))
      project.budget = amount.positive().parse(a.projectBudget)
      room.budget = amount.positive().nullable().parse(a.budget)
      break
    }
    case 'generate':
    case 'revise': {
      const room = r(),
        prev = a.type === 'revise' ? getPlan(s, room) : undefined
      const change = a.type === 'revise' ? note.min(2).parse(a.change) : ''
      if (change) requireThat(prev && prev.id === a.plan, 'Select the current proposal first.', 409)
      const plans = await propose(s, me, room, demo, prev, change)
      savePlans(s, plans)
      const plan = plans.find((x) => x.tier === 'Balanced') ?? plans[0]
      room.selected = plan.id
      s.messages.push({
        id: id(),
        room: room.id,
        owner,
        plan: plan.id,
        question: change || room.brief || 'Create three plans',
        answer: change ? plan.change + ' · ' + plan.summary : 'Three options saved. ' + plan.summary,
        at: now(),
      })
      return plan.id
    }
    case 'select': {
      const room = r(),
        plan = mine(get(s.proposals, a.plan))
      requireThat(plan.room === room.id)
      room.selected = plan.id
      break
    }
    case 'task': {
      const t = mine(get(s.tasks, a.task))
      const plan = mine(get(s.proposals, t.plan))
      const siblings = s.tasks.filter((i) => i.plan === plan.id)
      if (!t.done)
        requireThat(
          !siblings.some((x) => x.index < t.index && !x.done),
          'Finish the earlier stage first.',
          409
        )
      else for (const i of siblings) if (i.index > t.index) i.done = false
      t.done = !t.done
      break
    }
    case 'pick':
    case 'listPlan': {
      const room = r()
      const kind = a.type === 'listPlan' ? 'List' : z.enum(['Saved', 'List', 'Cart']).parse(a.kind)
      const items =
        a.type === 'listPlan'
          ? getPlan(s, room)?.items
          : [{ product: uuid.parse(a.product), qty: z.number().int().min(0).max(10000).parse(a.qty) }]
      requireThat(items?.length, 'Choose a furnished plan first.', 400)
      for (const item of items) {
        const p = get(s.products, item.product)
        if (item.qty && kind === 'Cart') requireThat(p.stock, 'This item is unavailable.', 400)
        const existing = s.picks.find(
          (i) => i.room === room.id && i.owner === owner && i.product === p.id && i.kind === kind
        )
        if (!item.qty) s.picks = s.picks.filter((x) => x !== existing)
        else if (existing) existing.qty = item.qty
        else s.picks.push({ id: id(), owner, room: room.id, product: p.id, kind, qty: item.qty })
      }
      break
    }
    case 'request': {
      const room = r(),
        project = mine(get(s.projects, room.project)),
        service = get(s.services, a.service)
      const mode = z.enum(['Cart', 'List', 'Service', 'Plan']).parse(a.mode)
      const picked = s.picks.filter((i) => i.owner === owner && i.room === room.id && i.kind === mode)
      const items =
        mode === 'Plan'
          ? (getPlan(s, room)?.items ?? []).map((i) => ({ name: i.name, price: i.price, qty: i.qty }))
          : picked.map((i) => {
              const p = get(s.products, i.product)
              requireThat(p.stock, 'Remove unavailable products first.', 409)
              return { name: p.name, price: p.price, qty: i.qty }
            })
      requireThat(mode === 'Service' || items.length, 'Select items before requesting a quote.', 400)
      const media = a.share
        ? s.media.find(
            (m) => m.room === room.id && m.owner === owner && m.kind === 'Room' && m.id === a.share
          )
        : undefined
      const j: Job = {
        id: id(),
        room: room.id,
        owner,
        worker: null,
        context: [
          project.name,
          project.city,
          room.type,
          room.length + ' × ' + room.width + ' ' + room.unit,
          room.style,
          project.scope,
          room.needs.join(', '),
        ]
          .filter(Boolean)
          .join(' · '),
        service: service.name,
        items,
        budget: amount.positive().parse(a.budget),
        notes: note.parse(a.notes),
        when: label.parse(a.when),
        status: 'Requested',
        at: now(),
        share: media?.id,
      }
      s.jobs.push(j)
      history(s, me, j, 'Request received')
      notify(s, owner, 'Your ' + j.service + ' request is awaiting assignment.')
      return j.id
    }
    case 'assign': {
      requireThat(admin)
      const j = job(),
        worker = get(s.profiles, a.worker)
      requireThat(worker.active && worker.role === 'worker' && worker.approval === 'Approved')
      requireThat(
        ['Requested', 'Assigned', 'Reviewed', 'Quoted'].includes(j.status),
        'This job can no longer be reassigned.',
        409
      )
      if (j.worker && j.worker !== worker.id)
        notify(s, j.worker, 'Your ' + j.service + ' assignment has been reassigned.')
      j.worker = worker.id
      j.status = 'Assigned'
      history(s, me, j, 'Assigned to ' + worker.name)
      break
    }
    case 'quote': {
      const j = job()
      requireThat(assigned(me, j) && j.status === 'Reviewed')
      const q = {
        id: id(),
        job: j.id,
        worker: owner,
        scope: note.min(2).parse(a.scope),
        materials: amount.parse(a.materials),
        labour: amount.parse(a.labour),
        days: z.number().int().min(1).max(365).parse(a.days),
        at: now(),
      }
      requireThat(q.labour + q.materials > 0, 'The quotation must have a cost.', 400)
      s.quotes.push(q)
      j.status = 'Quoted'
      history(s, me, j, 'Quoted ' + pkr(q.materials + q.labour) + ' for ' + q.days + ' days.')
      break
    }
    case 'status': {
      const j = job(),
        next = z.enum(statuses).parse(a.status)
      const flow: Partial<Record<Status, Status[]>> = {
        Assigned: ['Reviewed', 'Requested'],
        Accepted: ['Scheduled'],
        Scheduled: ['In progress'],
        'In progress': ['Completed'],
      }
      const cancel =
        next === 'Cancelled' &&
        (customer || admin) &&
        !['Completed', 'Cancelled', 'In progress'].includes(j.status)
      const accept = customer && j.status === 'Quoted' && next === 'Accepted'
      requireThat(
        cancel || accept || (assigned(me, j) && flow[j.status]?.includes(next)),
        'That transition is unavailable.',
        409
      )
      if (next === 'Requested') j.worker = null
      const msg = note.parse(a.body ?? '')
      if (next === 'Scheduled') j.when = label.parse(msg)
      j.status = next
      history(s, me, j, (next === 'Requested' ? 'Assignment declined' : next) + (msg ? ' · ' + msg : ''))
      break
    }
    case 'update': {
      const j = job()
      requireThat(!['Cancelled', 'Completed'].includes(j.status))
      history(s, me, j, note.min(1).parse(a.body))
      break
    }
    case 'pay': {
      const j = job()
      requireThat(customer && ['Accepted', 'Scheduled', 'In progress', 'Completed'].includes(j.status))
      const q = latestQuote(s, j)
      requireThat(q && !s.payments.some((p) => p.job === j.id && p.status !== 'Rejected'))
      const method = z.enum(['Cash on delivery', 'Bank transfer']).parse(a.method)
      s.payments.push({
        id: id(),
        job: j.id,
        method,
        amount: q.labour + q.materials,
        status: 'Submitted',
        at: now(),
      })
      history(s, me, j, 'Demo payment submitted · ' + method)
      break
    }
    case 'confirm': {
      requireThat(admin)
      const p = get(s.payments, a.payment)
      requireThat(p.status === 'Submitted')
      p.status = z.enum(['Confirmed', 'Rejected']).parse(a.status)
      history(s, me, get(s.jobs, p.job), 'Demo payment · ' + p.status)
      break
    }
    case 'member': {
      requireThat(admin)
      const p = get(s.profiles, a.member)
      requireThat(p.role !== 'admin' && p.id !== me.id)
      if (a.approval) {
        requireThat(p.role === 'worker')
        p.approval = z.enum(['Approved', 'Rejected']).parse(a.approval)
      } else if (a.role) {
        requireThat(
          !s.jobs.some((j) => j.owner === p.id || j.worker === p.id) &&
            !s.projects.some((x) => x.owner === p.id),
          'Only unused accounts can change role.',
          409
        )
        p.role = z.enum(['worker', 'customer']).parse(a.role)
        p.approval = p.role === 'worker' ? 'Pending' : 'Approved'
      } else p.active = !p.active
      notify(s, p.id, 'Account updated · ' + p.role + ' · ' + p.approval)
      break
    }
    case 'product': {
      requireThat(admin)
      const data = productInput.parse(a.data)
      if (a.id) Object.assign(get(s.products, a.id), data)
      else s.products.push({ ...data, id: id() })
      break
    }
    case 'service': {
      requireThat(admin)
      const data = { name: label.parse(a.name), rate: amount.positive().parse(a.rate) }
      if (a.id) Object.assign(get(s.services, a.id), data)
      else s.services.push({ ...data, id: id() })
      break
    }
    case 'read':
      for (const n of s.notifications) if (n.owner === owner) n.read = true
      break
    case 'ticket':
      s.tickets.push({ id: id(), owner, body: note.min(2).parse(a.body), reply: '', at: now() })
      break
    case 'reply': {
      requireThat(admin)
      const t = get(s.tickets, a.id)
      t.reply = note.min(1).parse(a.reply)
      notify(s, t.owner, 'Support replied · ' + t.reply)
      break
    }
    default:
      throw new Problem('Unknown action.')
  }
}
export function latestQuote(s: State, j: Job) {
  return s.quotes
    .filter((q) => q.job === j.id && q.worker === j.worker)
    .sort((a, b) => b.at.localeCompare(a.at))[0]
}
