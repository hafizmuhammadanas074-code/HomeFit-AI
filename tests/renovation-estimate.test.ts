import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculateRenovationEstimate } from '../lib/renovation-estimate'

test('Renovation estimates use catalogue rates and bound inputs', () => {
  const catalog = [
    { id: 'p', name: 'Painter', rate: 2300 },
    { id: 'i', name: 'Installer', rate: 1800 },
  ]
  const scope = [
    { serviceId: 'p', lowDays: 2, highDays: 3 },
    { serviceId: 'i', lowDays: 1, highDays: 2 },
  ]
  const estimate = calculateRenovationEstimate(catalog, scope, 5000, 8000)
  assert.deepEqual(
    [estimate.labourLow, estimate.labourHigh, estimate.totalLow, estimate.totalHigh],
    [6400, 10500, 11400, 18500]
  )
  assert.throws(() => calculateRenovationEstimate(catalog, [scope[0], scope[0]]), /once/)
  for (const highDays of [1, 2.5, 366])
    assert.throws(() => calculateRenovationEstimate(catalog, [{ ...scope[0], highDays }]), /workdays/)
  assert.throws(
    () => calculateRenovationEstimate(catalog, [{ ...scope[0], serviceId: 'unknown' }]),
    /catalogue/
  )
  assert.throws(() => calculateRenovationEstimate(catalog, scope, 5001, 5000), /range/)
})
