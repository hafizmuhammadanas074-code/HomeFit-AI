import type { Service } from './types'
export const estimateLimits = { services: 6, workdays: 365, materials: 100_000_000 } as const
export type EstimateScope = { serviceId: string; lowDays: number; highDays: number }
function whole(n: number, min: number, max: number) {
  return Number.isSafeInteger(n) && n >= min && n <= max
}
export function calculateRenovationEstimate(
  services: readonly Service[],
  scope: EstimateScope[],
  materialsLow = 0,
  materialsHigh = 0
) {
  if (!scope.length || scope.length > estimateLimits.services)
    throw new Error('Choose between one and six services.')
  if (
    !whole(materialsLow, 0, estimateLimits.materials) ||
    !whole(materialsHigh, materialsLow, estimateLimits.materials)
  ) {
    throw new Error('Enter a valid materials range, with the larger amount second.')
  }
  const seen = new Set<string>()
  const lines = scope.map(({ serviceId, lowDays, highDays }) => {
    const service = services.find((s) => s.id === serviceId)
    if (!service || !whole(service.rate, 1, 100_000_000))
      throw new Error('Choose a trade with a catalogue rate.')
    if (seen.has(serviceId)) throw new Error('Choose each trade only once.')
    seen.add(serviceId)
    if (
      !whole(lowDays, 1, estimateLimits.workdays) ||
      !whole(highDays, lowDays, estimateLimits.workdays)
    ) {
      throw new Error('Enter whole workdays, with the larger number second.')
    }
    return { service, lowDays, highDays, low: service.rate * lowDays, high: service.rate * highDays }
  })
  const labourLow = lines.reduce((n, line) => n + line.low, 0)
  const labourHigh = lines.reduce((n, line) => n + line.high, 0)
  return {
    lines,
    labourLow,
    labourHigh,
    materialsLow,
    materialsHigh,
    totalLow: labourLow + materialsLow,
    totalHigh: labourHigh + materialsHigh,
  }
}
