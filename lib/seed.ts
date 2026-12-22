import { fixed, products, services } from './catalog'
import { blank, Room, Project, now } from './types'
import { profile, savePlans, history } from './actions'
import { design } from './planner'
export const accounts = [
  { key: fixed(1), role: 'customer', name: 'Amina Khan', detail: 'Lahore · compact bedroom' },
  { key: fixed(2), role: 'customer', name: 'Zain Ali', detail: 'Karachi · family living room' },
  { key: fixed(3), role: 'worker', name: 'Bilal Ahmed', detail: 'Carpentry & installation' },
  { key: fixed(4), role: 'worker', name: 'Sana Malik', detail: 'Design & painting' },
  { key: fixed(5), role: 'admin', name: 'Hira Shah', detail: 'Operations & approvals' },
  { key: fixed(6), role: 'worker', name: 'Omar Raza', detail: 'Electrician · applicant' },
] as const
export function seed() {
  const s = blank()
  s.products = structuredClone(products)
  s.services = structuredClone(services)
  accounts.forEach((a, i) => {
    const p = profile(a.key, a.name, '', a.role === 'worker')
    p.role = a.role
    p.city = i === 1 || i === 3 ? 'Karachi' : 'Lahore'
    if (i !== 5) p.approval = 'Approved'
    if (i === 0) p.preferences = 'Light oak, minimal clutter and extra storage'
    if (i === 1) {
      p.household = 5
      p.preferences = 'Space for children and our cat'
    }
    if (a.role === 'worker') {
      p.skills = a.detail
      p.experience = 'Residential interiors'
      p.availability = 'Weekdays'
      p.rate = 'Quote per project'
    }
    s.profiles.push(p)
  })
  for (const i of [0, 1]) {
    const me = s.profiles[i],
      owner = me.id
    const project: Project = {
      id: fixed(10 + i),
      owner,
      name: i ? 'Clifton family house' : 'Gulberg apartment',
      property: i ? 'House' : 'Apartment',
      city: me.city,
      budget: i ? 470000 : 125000,
      scope: i ? 'Full room renovation' : 'Furnishing',
      timeline: 'Next month',
      urgency: 'Flexible',
    }
    const room: Room = {
      id: fixed(20 + i),
      project: project.id,
      owner,
      type: i ? 'Living room' : 'Bedroom',
      unit: 'm',
      length: i ? 6.2 : 3.6,
      width: i ? 5 : 3,
      height: i ? 3 : null,
      condition: i ? 'Faded paint' : 'Bare room',
      use: i ? 'Family gatherings' : 'Sleep and reading',
      style: i ? 'Contemporary' : 'Minimalist',
      colours: i ? 'Olive green, warm ivory' : 'Cream and beige',
      materials: i ? 'Walnut wood, linen' : 'Oak wood',
      keep: '',
      remove: '',
      needs: i ? ['Child friendly', 'Pet friendly', 'Durability'] : ['Extra storage'],
      brief: i
        ? 'Create a durable family lounge with warm walnut finishes.'
        : 'I want a calm bedroom with more storage on a small budget.',
      budget: i ? 390000 : 92000,
    }
    s.projects.push(project)
    s.rooms.push(room)
    const plans = design(s, me, room)
    savePlans(s, plans)
    room.selected = plans[1].id
    s.messages.push({
      id: fixed(31 + i),
      owner,
      room: room.id,
      plan: room.selected,
      question: room.brief,
      answer: plans[1].summary,
      at: now(),
    })
    s.notifications.push({
      id: fixed(41 + i),
      owner,
      at: now(),
      body: 'Three design options are ready for your ' + room.type.toLowerCase() + '.',
      read: false,
    })
    if (i === 0) {
      s.picks.push({ id: fixed(62), owner, room: room.id, kind: 'Saved', product: fixed(107), qty: 1 })
      s.jobs.push({
        id: fixed(50),
        owner,
        room: room.id,
        worker: null,
        service: 'Carpenter',
        context: 'Gulberg apartment · Lahore · Bedroom · 3.6 × 3 m',
        notes: 'Install slim shelving. Please check the wall before quoting.',
        when: 'Next month',
        budget: 18000,
        items: [{ name: 'Slim oak shelves', price: 8900, qty: 1 }],
        status: 'Requested',
        at: now(),
      })
      const j = s.jobs[0]
      history(s, me, j, 'Carpentry requested.')
      j.status = 'Assigned'
      j.worker = fixed(3)
      history(s, s.profiles[4], j, 'Assigned to Bilal Ahmed')
    }
  }
  return s
}
