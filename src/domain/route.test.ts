import { expect, it } from 'vitest'
import { routeDistance } from './route'

it('sums GPS segments in kilometres and handles a single point', () => {
  expect(routeDistance([])).toBe(0)
  expect(routeDistance([{ lat: 0, lon: 0 }])).toBe(0)
  expect(
    routeDistance([
      { lat: 0, lon: 0 },
      { lat: 0, lon: 1 },
    ]),
  ).toBeCloseTo(111.19, 1)
})
