import { z } from 'zod'
import model from '../ml/model.json'
import {
  allowance,
  Brief,
  featureSchema,
  get,
  id,
  Match,
  now,
  Person,
  pkr,
  Plan,
  Product,
  proposalSchema,
  Room,
  State,
  styles,
  tiers,
  uuid,
} from './types'

const mlValid =
  model.weights.length === 9 && model.weights.every(Number.isFinite) && Number.isFinite(model.intercept)
export const modelEnabled = () => mlValid && process.env.RULES_ONLY !== '1'
export const predict = (x: number[]) =>
  1 / (1 + Math.exp(-model.weights.reduce((v, w, i) => v + w * x[i], model.intercept)))
const intersect = (a: string, b: string) =>
  a
    .toLowerCase()
    .split(/[^a-z]+/)
    .some((k) => k.length > 2 && b.toLowerCase().includes(k))
const metres = (r: Room, n: number) => n * (r.unit === 'ft' ? 0.3048 : 1)
const planText = (text: string) =>
  text.length > 1300
    ? text
        .slice(0, 1299)
        .replace(/[\uD800-\uDBFF]$/, '')
        .trimEnd() + '…'
    : text

const materials = ['Tiles', 'Flooring', 'Paint', 'Wallpaper', 'Ceiling', 'Hardware', 'Door']
const core: Record<Room['type'], string[]> = {
  'Living room': ['Sofa', 'Table', 'Rug', 'Curtains', 'TV unit', 'Decor', 'Fan'],
  Bedroom: ['Bed', 'Storage', 'Lamp', 'Curtains', 'Rug', 'Desk', 'Fan'],
  Kitchen: ['Cabinet', 'Lighting', 'Storage', 'Hardware', 'Tiles'],
  Bathroom: ['Basin', 'Lighting', 'Storage', 'Tiles', 'Hardware'],
  Study: ['Desk', 'Chair', 'Storage', 'Lamp', 'Rug', 'Curtains'],
  Balcony: ['Chair', 'Table', 'Lighting', 'Tiles'],
  'Dining room': ['Dining table', 'Chair', 'Lighting', 'Rug', 'Decor', 'Curtains'],
}
const arrangement: Record<Room['type'], string> = {
  'Living room': 'Centre seating along the longest clear wall and keep the main route behind the table.',
  Bedroom: 'Place the headboard against a solid wall. Keep drawer travel clear of door swings.',
  Kitchen: 'Group prep space near the existing sink and keep the fridge approach clear.',
  Bathroom: 'Work around existing plumbing points and keep the door swing and wet zone free.',
  Study: 'Set the desk perpendicular to a window to cut screen glare. Keep shelving within reach.',
  Balcony:
    'Use the sheltered side for seating. Keep drains and the exit clear. Verify weather exposure and loading on site.',
  'Dining room': 'Centre the table under the light and allow for the chairs to pull out on every side.',
}
const colourMap: Record<string, string> = {
  blue: '#597791',
  green: '#54705A',
  sage: '#9EAE90',
  olive: '#818055',
  pink: '#D9A3A1',
  orange: '#C47E4B',
  yellow: '#D6AF55',
  black: '#353533',
  grey: '#949794',
  gray: '#969792',
  white: '#FAF9F4',
  rust: '#AE6047',
  red: '#A44F42',
  cream: '#F5EAD5',
  brown: '#845A40',
  beige: '#DDCBB4',
  purple: '#85678F',
  teal: '#457775',
  navy: '#304457',
  terracotta: '#BE704E',
}
function palette(b: Brief, t: number) {
  const accent = Object.keys(colourMap)
    .filter((x) => new RegExp('\\b' + x + '\\b', 'i').test(b.colours))
    .map((x) => colourMap[x])
  const shades: Record<string, string[]> = {
    Minimalist: ['#F6F4EF', '#DFDCD4', '#B3B0A6', '#383B36'],
    Modern: ['#F2E9DA', '#D5BEA0', '#958B75', '#4D5B50'],
    Scandinavian: ['#F3F2EB', '#DED9C7', '#95A793', '#AE8661'],
    Traditional: ['#F3E0BD', '#C79B64', '#894832', '#315758'],
    Industrial: ['#D9D3CD', '#8D8D8A', '#714A39', '#303331'],
    Contemporary: ['#F6F0E4', '#CCB9AF', '#877869', '#4B5953'],
  }
  const a = shades[b.style] || shades.Modern
  return [
    b.bright ? '#FFFFFA' : a[0],
    b.bright ? '#F4EBD7' : a[1],
    accent[0] || a[2],
    accent[1] || a[3],
    /wood|oak|walnut/i.test(b.materials) ? '#886442' : ['#BCAD96', '#908768', '#654D3D'][t],
  ]
}
export function extract(s: State, user: Person, r: Room, previous?: Plan, change = ''): Brief {
  const p = get(s.projects, r.project),
    cap = allowance(s, p, r),
    old = previous?.brief
  const text = [r.brief, r.use, r.needs.join(' '), user.preferences, old?.needs.join(' '), change].join(
    ' '
  )
  const matches = (re: RegExp) => re.test(text)
  const needs = new Set(old?.needs ?? r.needs)
  for (const [re, n] of [
    [/storage|clutter|shelv|wardrobe|organis/i, 'Extra storage'],
    [/clean|washable/i, 'Easy cleaning'],
    [/pet|cat\b|dog\b/i, 'Pet friendly'],
    [/kid|child|toddler/i, 'Child friendly'],
    [/durab|heavy use/i, 'Durability'],
    [/accessib|wheelchair|mobility/i, 'Accessibility'],
    [/desk|study|work from home/i, 'Workspace'],
  ] as const)
    if (matches(re)) needs.add(n)
  if (user.household >= 4) needs.add('Durability')
  const bright =
    old?.bright || matches(/bright|lighten|daylight|lighter/i) || r.needs.includes('More daylight')
  if (bright) needs.add('More daylight')
  const reduction = /cheaper|reduc|save|cut|lower|less|affordable|optimise|optimize/i.test(change)
  const percent = Math.min(100, Number(change.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ?? 10))
  let target = Math.min(cap, old?.target ?? cap)
  if (previous && reduction)
    target = Math.min(target, Math.floor(previous.cost.total * (1 - percent / 100)))
  if (/fit (my |the )?budget/i.test(change)) target = cap
  if (/fit my current target/i.test(change)) target = Math.min(cap, old?.target ?? cap)
  const preferred = (old ? change : r.brief).toLowerCase()
  const style = styles.find((k) => preferred.includes(k.toLowerCase())) ?? old?.style ?? r.style
  const colours = Object.keys(colourMap).filter((x) =>
    new RegExp('\\b' + x + '\\b', 'i').test(preferred)
  )
  const removal = change.match(/(?:remove|without|drop|exclude|no )\s*(?:the )?([^.,]+)/i)?.[1] ?? ''
  const wood = /wood|oak|walnut/i.test(preferred)
  return featureSchema.parse({
    style,
    bright,
    needs: [...needs],
    goal: old?.goal || r.brief || r.use || p.scope,
    colours: [colours.join(' '), old?.colours || r.colours || user.preferences.slice(0, 180)]
      .join(' ')
      .trim()
      .slice(0, 500),
    materials: ((wood ? 'Natural wood, ' : '') + (old?.materials || r.materials)).trim().slice(0, 500),
    remove: [old?.remove ?? r.remove, removal].filter(Boolean).join(', ').slice(0, 1300),
    keep: old?.keep ?? r.keep,
    target,
    area: +(metres(r, r.length) * metres(r, r.width)).toFixed(2),
    dimensions: r.length + ' × ' + r.width + ' ' + r.unit,
  })
}
export function rank(s: State, r: Room, b: Brief, ml = modelEnabled()): Match[] {
  const width = metres(r, r.width) * 100,
    length = metres(r, r.length) * 100
  return s.products
    .map((p) => {
      const fits = (p.w <= width && p.d <= length) || (p.w <= length && p.d <= width)
      const suitable = p.rooms.includes(r.type)
      const style = p.styles.includes(b.style),
        colour = intersect(p.colour, b.colours),
        material = intersect(p.material, b.materials)
      const saved = s.picks.some((i) => i.kind === 'Saved' && i.product === p.id && i.owner === r.owner)
      const matched = b.needs.filter((n) =>
        n === 'Workspace'
          ? p.category === 'Desk'
          : n === 'More daylight'
            ? /bright/.test(p.tags)
            : n === 'Durability'
              ? /durable/.test(p.tags)
              : intersect(n, p.tags)
      )
      const need = matched.length > 0
      const durable = /durable/.test(p.tags) && /durab|child|pet/i.test(b.needs.join(' '))
      const affordable = p.price <= b.target
      const excluded =
        intersect(p.category, b.remove + ' ' + b.keep) ||
        [b.remove, b.keep].some((x) => x.toLowerCase().includes(p.name.toLowerCase()))
      const why = [
        !fits && 'Too large for this footprint',
        !suitable && 'Different room type',
        !p.stock && 'Unavailable',
        !affordable && 'Above your available budget',
        excluded && 'Excluded by your keep or remove list',
      ].filter(Boolean)
      const x = [
        Math.max(0, 1 - p.price / Math.max(1, b.target)),
        +suitable,
        +style,
        +colour,
        +fits,
        +material,
        +durable,
        +need,
        +saved,
      ]
      const main = core[r.type].slice(0, 2).includes(p.category)
      const score =
        (ml
          ? predict(x)
          : 0.27 * x[0] +
            0.2 * x[2] +
            0.1 * x[3] +
            0.08 * x[5] +
            0.08 * x[6] +
            0.19 * x[7] +
            0.08 * x[8]) + (main ? 0.18 : 0)
      const reason = why.length
        ? why.join(' · ')
        : [
            saved && 'Saved by you',
            need && 'Supports ' + matched.map((n) => n.toLowerCase()).join(' and '),
            style && b.style + ' style',
            colour && p.colour + ' tones',
            material && p.material,
            durable && 'Durable finish',
            main && 'Core ' + r.type.toLowerCase() + ' piece',
            p.w + ' × ' + p.d + ' cm fits the room bounds',
            Math.ceil((100 * p.price) / Math.max(1, b.target)) + '% of available budget',
          ]
            .filter(Boolean)
            .join(' · ')
      return {
        id: p.id,
        eligible: !why.length,
        score: why.length ? -1 : score,
        reason: planText(reason),
      }
    })
    .sort((a, b) => b.score - a.score)
}

const short = z.string().trim().min(1).max(420)
export const guidance = z.object({
  priorities: z.array(z.string().max(70)).max(4),
  concepts: z
    .array(
      z.object({
        tier: z.enum(tiers),
        summary: short,
        layout: short,
        products: z.array(uuid).max(8),
        tradeoff: short,
        work: short,
      })
    )
    .min(1)
    .max(3),
})
export type Guidance = z.infer<typeof guidance>
function work(
  s: State,
  r: Room,
  items: Plan['items'],
  renovate: boolean,
  full: boolean,
  description?: string
) {
  const list: Plan['tasks'] = []
  const add = (title: string, detail: string, service: string, days: number, cats: string[]) => {
    const related = items.filter((i) => cats.includes(i.category))
    list.push({
      title,
      detail,
      service,
      days,
      labour: days * (s.services.find((x) => x.name === service)?.rate ?? 0),
      after: list.at(-1)?.title ?? '',
      materials: planText(
        related.map((x) => x.qty + ' × ' + x.name + ' (' + pkr(x.qty * x.price) + ')').join(', ') ||
          'Confirm supplies at inspection'
      ),
    })
  }
  const has = (...cats: string[]) => items.some((i) => cats.includes(i.category))
  if (renovate)
    add(
      'Site survey & preparation',
      'Check openings, surfaces and access. Confirm the work sequence and quantities.',
      'Contractor',
      1,
      []
    )
  if (has('Basin') || (renovate && r.type === 'Kitchen'))
    add(
      'Plumbing review',
      'A qualified plumber must inspect existing points and confirm fixture fit.',
      'Plumber',
      1,
      ['Basin']
    )
  if (full && has('Ceiling'))
    add(
      'Ceiling work',
      'Obtain professional clearance for fixings and ceiling finishes.',
      'Contractor',
      2,
      ['Ceiling']
    )
  if (has('Lighting', 'Fan'))
    add(
      'Lighting & electrical',
      'Have a qualified electrician inspect and install the selected fittings.',
      'Electrician',
      1,
      ['Lighting', 'Fan']
    )
  if (has('Paint', 'Wallpaper'))
    add(
      'Wall preparation & finish',
      'Confirm the finish with a sample and schedule surface preparation.',
      'Painter',
      2,
      ['Paint', 'Wallpaper']
    )
  if (has('Flooring', 'Tiles'))
    add(
      'Floor finishing',
      'Confirm substrate, transitions and slip resistance with a specialist.',
      'Tiler',
      Math.max(1, Math.ceil(items.find((i) => ['Tiles', 'Flooring'].includes(i.category))!.qty / 12)),
      ['Flooring', 'Tiles']
    )
  if (has('Storage', 'Cabinet', 'Hardware', 'Door'))
    add(
      'Storage & carpentry',
      'Check reach, wall support and safe anchoring with the installer.',
      'Carpenter',
      1,
      ['Storage', 'Cabinet', 'Hardware', 'Door']
    )
  if (
    items.some(
      (i) =>
        !materials.includes(i.category) &&
        !['Lighting', 'Basin', 'Fan', 'Cabinet', 'Storage'].includes(i.category)
    )
  )
    add(
      'Delivery & placement',
      description || 'Confirm doorway clearance, assemble pieces and test circulation.',
      'Installer',
      1,
      items
        .map((i) => i.category)
        .filter(
          (k) =>
            !materials.includes(k) && !['Lighting', 'Basin', 'Fan', 'Cabinet', 'Storage'].includes(k)
        )
    )
  if (!list.length)
    list.push({
      title: 'Review what you can reuse',
      detail: 'Take site measurements and request a quote before buying.',
      materials: 'No purchases in this phase',
      service: 'Designer',
      days: 1,
      labour: 0,
      after: '',
    })
  return list
}
function costOf(items: Plan['items'], tasks: Plan['tasks']) {
  const mat = items
    .filter((i) => materials.includes(i.category))
    .reduce((a, i) => a + i.qty * i.price, 0)
  const products = items.reduce((a, i) => a + i.qty * i.price, 0) - mat
  const labour = tasks.reduce((a, t) => a + t.labour, 0),
    delivery = items.length ? Math.round(850 + (mat + products) * 0.018) : 0
  const service = Math.round((products + mat + labour) * 0.02),
    subtotal = mat + products + labour + delivery + service,
    contingency = Math.ceil(subtotal * 0.1)
  return {
    products,
    materials: mat,
    labour,
    delivery,
    service,
    contingency,
    total: subtotal + contingency,
  }
}
export function design(
  s: State,
  me: Person,
  r: Room,
  previous?: Plan,
  change = '',
  advice?: Guidance,
  source = 'Rules planner'
): Plan[] {
  const project = get(s.projects, r.project)
  const b = extract(s, me, r, previous, change)
  if (advice) b.needs = [...new Set([...b.needs, ...advice.priorities])].slice(0, 18)
  const ranks = rank(s, r, b)
  const renovate = /renovation/i.test(project.scope),
    full = /full/i.test(project.scope)
  const storage = b.needs.includes('Extra storage')
  const optimize =
    !!previous &&
    (b.target < previous.cost.total ||
      b.target < allowance(s, project, r) ||
      /fit (my |the )?budget/i.test(change))
  return (previous ? [previous.tier] : [...tiers]).map((tier) => {
    const t = tiers.indexOf(tier),
      g = advice?.concepts.find((c) => c.tier === tier)
    const chosen: Plan['items'] = []
    const all = core[r.type]
    const howMany = [2, 4, 7][t]
    const cats = [
      all[0],
      ...(r.type === 'Dining room' ? ['Chair'] : []),
      ...(storage ? ['Storage'] : []),
      ...(b.needs.includes('Workspace') ? ['Desk'] : []),
      ...(b.bright ? ['Lighting'] : []),
      ...all.slice(1, howMany),
    ]
    const wet = ['Kitchen', 'Bathroom', 'Balcony'].includes(r.type)
    if (renovate) {
      cats.splice(1, 0, wet ? 'Tiles' : 'Paint')
      if (full && !wet) cats.push('Flooring', 'Ceiling')
    }
    if (g)
      for (const key of g.products) {
        const p = s.products.find((p) => p.id === key)
        if (p && !materials.includes(p.category)) cats.push(p.category)
      }
    const note: string[] = []
    let area = 0
    const calc = () => {
      const tasks = work(s, r, chosen, renovate, full, g?.work)
      return { tasks, cost: costOf(chosen, tasks) }
    }
    for (const category of new Set(cats)) {
      const candidates = s.products.filter(
        (p) => p.category === category && p.stock && p.rooms.includes(r.type)
      )
      const options = candidates
        .map((p) => ({ p, m: get(ranks, p.id) }))
        .filter(
          ({ m }) => m.eligible || (t === 2 && !optimize && m.reason === 'Above your available budget')
        )
      if (!options.length) {
        if (!intersect(category, b.keep + ' ' + b.remove))
          note.push('Defer ' + category.toLowerCase() + ' pending a suitable option.')
        continue
      }
      const value = (p: Product, m: Match) =>
        (g?.products.includes(p.id) ? 0.22 : 0) +
        m.score +
        (storage && p.tags.includes('storage') ? 0.17 : 0) +
        (t === 2 ? (p.price / Math.max(...options.map((x) => x.p.price))) * 0.68 : 0)
      options.sort((a, c) =>
        t === 0 || optimize ? a.p.price - c.p.price : value(c.p, c.m) - value(a.p, a.m)
      )
      const { p, m } = options[0]
      const qty =
        p.unit === 'm²'
          ? Math.ceil(b.area * 1.08)
          : category === 'Ceiling'
            ? Math.ceil((b.area * 1.08) / 2.97)
            : category === 'Paint' && r.height
              ? Math.ceil((2 * metres(r, r.length + r.width) * metres(r, r.height)) / 20)
              : category === 'Chair' && r.type === 'Dining room'
                ? Math.min(6, me.household)
                : 1
      const footprint = [
        'Bed',
        'Sofa',
        'Storage',
        'Desk',
        'Chair',
        'Table',
        'Dining table',
        'Cabinet',
        'Basin',
        'TV unit',
      ].includes(category)
        ? (p.w * p.d * qty) / 10000
        : 0
      if (footprint && area + footprint > b.area * (b.needs.includes('Accessibility') ? 0.45 : 0.62)) {
        note.push('Leave out ' + p.name + ' to protect walking space.')
        continue
      }
      chosen.push({
        product: p.id,
        category,
        name: p.name,
        material: p.material,
        price: p.price,
        unit: p.unit,
        qty,
        reason: m.reason,
      })
      if ((optimize || t === 0) && calc().cost.total > b.target) {
        chosen.pop()
        note.push('Phase ' + p.name + ' later to save ' + pkr(p.price * qty) + ' on goods.')
        continue
      }
      area += footprint
    }
    const { tasks, cost } = calc()
    const reasons = [
      b.dimensions + ' gives ' + b.area + ' m² for ' + (r.use || r.type.toLowerCase()) + '.',
      b.needs.length
        ? 'Priorities include ' + b.needs.join(', ') + '.'
        : 'Sized for a household of ' + me.household + '.',
    ]
    if (b.keep) reasons.push('Retain ' + b.keep.slice(0, 400) + '.')
    if (b.remove) reasons.push('Leave out ' + b.remove.slice(0, 400) + '.')
    if (cost.total > b.target)
      note.unshift(
        'Over target by ' + pkr(cost.total - b.target) + '. Try a lower tier or phase the optional work.'
      )
    if (previous)
      for (const i of previous.items) {
        const alt = chosen.find((x) => x.category === i.category)
        if (alt && alt.price < i.price)
          note.unshift(
            'Swap ' +
              i.name +
              ' for ' +
              alt.name +
              ' to save ' +
              pkr((i.price - alt.price) * Math.min(i.qty, alt.qty)) +
              '. Check the smaller size or simpler finish.'
          )
        else if (!alt) note.push('Removed ' + i.name + ' (' + pkr(i.price * i.qty) + ' in goods).')
      }
    const delta = previous ? previous.cost.total - cost.total : 0
    const changeSummary = previous
      ? [
          b.bright && !previous.brief.bright && 'Lighter palette',
          b.style !== previous.brief.style && b.style + ' styling',
          b.materials !== previous.brief.materials && 'Updated finishes',
          ...b.needs.filter((n) => !previous.brief.needs.includes(n)),
          ...chosen
            .filter((i) => !previous.items.some((a) => i.product === a.product))
            .map((i) => 'Added ' + i.name),
          ...previous.items
            .filter((i) => !chosen.some((a) => i.product === a.product))
            .map((i) => 'Removed ' + i.name),
          delta ? (delta > 0 ? 'Save ' : 'Add ') + pkr(Math.abs(delta)) : 'Total unchanged',
        ]
          .filter(Boolean)
          .join(' · ')
      : ''
    const main = chosen[0]
    const concept =
      (main
        ? 'Start with the ' + main.name + ' in ' + main.material.toLowerCase() + '. '
        : 'Reuse existing pieces until a suitable purchase fits. ') +
      (b.bright ? 'Use pale surfaces to reflect daylight. ' : '') +
      (storage ? 'Concentrate storage on one wall. ' : '') +
      (b.materials ? 'Favour ' + b.materials.slice(0, 90) + ' finishes where available. ' : '') +
      (b.style === 'Minimalist' ? 'Keep open surfaces free of decor.' : '')
    return proposalSchema.parse({
      id: id(),
      room: r.id,
      owner: me.id,
      at: now(),
      tier,
      brief: b,
      parent: previous?.id,
      source,
      summary: g?.summary || concept,
      layout:
        (g?.layout || arrangement[r.type]) +
        (b.needs.includes('Accessibility')
          ? ' Protect continuous clear routes and verify turning space on site.'
          : ''),
      palette: palette(b, t),
      items: chosen,
      cost,
      tasks,
      reasons: reasons.map(planText),
      tradeoffs: [
        g?.tradeoff ||
          [
            'Fewer pieces and simpler finishes leave more cash for later.',
            'Balances everyday use with coordinated finishes.',
            'More finishes and larger pieces can push the estimate over budget.',
          ][t],
        ...note,
      ],
      assumptions: [
        'Concept only. Check access, openings, services and clearances on site with a qualified professional.',
        ...(renovate
          ? [
              'Allow 8% floor waste. Paint assumes 20 m² per tin for two coats. Without height, one tin is a sample allowance. Confirm quantities on site.',
            ]
          : []),
        ...(!r.colours ? ['Unspecified colours use a suggested palette.'] : []),
        'Illustrative PKR rates, delivery and 10% contingency. Confirm all work and prices before ordering.',
      ],
      change: planText(changeSummary),
    })
  })
}
