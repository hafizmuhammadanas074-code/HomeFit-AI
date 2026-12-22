import type { ImageRoom, StudioProduct } from './image-studio-plan'

export const roomGoals = {
  furnish: 'Furnish the room',
  brighten: 'Make it feel brighter',
  storage: 'Add storage',
  cozy: 'Make it feel cosier',
} as const
export type RoomGoal = keyof typeof roomGoals

const goalCategories: Record<Exclude<RoomGoal, 'furnish'>, string[]> = {
  brighten: ['Curtains', 'Lighting', 'Lamp', 'Paint'],
  storage: ['Storage', 'Cabinet', 'TV unit'],
  cozy: ['Rug', 'Lamp', 'Decor', 'Curtains', 'Sofa'],
}
const essentials: Record<string, string[]> = {
  'Living room': ['Sofa', 'Table', 'Lighting', 'Rug', 'TV unit'],
  Bedroom: ['Bed', 'Storage', 'Lamp', 'Curtains'],
  Kitchen: ['Cabinet', 'Lighting', 'Tiles', 'Hardware'],
  Study: ['Desk', 'Chair', 'Lighting', 'Storage'],
  'Dining room': ['Dining table', 'Chair', 'Lighting'],
  Bathroom: ['Basin', 'Cabinet', 'Tiles', 'Lighting'],
  Balcony: ['Chair', 'Dining table', 'Lighting'],
}
const reasons: Record<string, string> = {
  Sofa: 'Start with seating and leave a clear path around it.',
  Table: 'Add a surface within easy reach of the seating.',
  Storage: 'Give everyday items a dedicated place.',
  Cabinet: 'Keep visually busy items behind closed doors.',
  'TV unit': 'Group electronics and accessories in one spot.',
  Curtains: 'Soften the window area. Check how much light the fabric lets through.',
  Lighting: 'Add a second light source instead of relying on daylight alone.',
  Lamp: 'Try a local pool of light next to a seat or bed.',
  Paint: 'Test a light swatch in the room before painting.',
  Rug: 'Group the furniture visually and soften the floor.',
  Decor: 'Try a small accent before replacing larger furniture.',
}

export function nextFurniture(
  goal: RoomGoal,
  room: Pick<ImageRoom, 'label' | 'style'>,
  catalogue: StudioProduct[],
  chosen: StudioProduct[]
) {
  const preferred = goal === 'furnish' ? (essentials[room.label] ?? []) : goalCategories[goal]
  const used = new Set(chosen.map((item) => item.category))
  for (const category of preferred) {
    if (used.has(category)) continue
    const candidates = catalogue.filter(
      (item) => item.category === category && item.rooms?.includes(room.label)
    )
    const product = candidates.find((item) => item.styles?.includes(room.style)) ?? candidates[0]
    if (product) {
      return { product, reason: reasons[category] ?? 'Use this as an anchor for the room.' }
    }
  }
  return null
}

export function photoRecommendation(goal: RoomGoal, pixels: { dark: number; bright: number }) {
  if (goal === 'brighten') {
    if (pixels.dark >= 30)
      return 'This photo has a lot of dark tones. Try a lamp in one dark corner or lighter fabric before changing the whole room.'
    if (pixels.bright >= 35)
      return 'This photo already has many bright tones. Try a sheer curtain to soften a bright window rather than adding more overhead light.'
    return 'The photo has a mix of light and dark tones. Try a pale curtain or a light rug to see which area benefits most.'
  }
  if (goal === 'storage')
    return 'Start with one wall or corner. Measure the available width and depth, then try a cabinet or vertical shelves without narrowing a walkway.'
  if (goal === 'cozy')
    return pixels.bright >= 35
      ? 'This photo has many bright tones. Compare the warm colour preview first, then try a warmer lamp or a textured rug.'
      : 'Try the warm preview, then layer one soft texture, such as a woven rug, before changing wall colours.'
  return 'Pick one main piece first, such as a sofa or bed. Measure it and leave room to walk before adding smaller pieces.'
}
