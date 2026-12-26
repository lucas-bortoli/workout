import type { ActiveCardio } from './model'

/** Calculate the length of a recorded GPS track in kilometres. */
export function routeDistance(route: ActiveCardio['route']): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  return route.slice(1).reduce((total, point, index) => {
    const previous = route[index]
    const lat = radians(point.lat - previous.lat)
    const lon = radians(point.lon - previous.lon)
    const a =
      Math.sin(lat / 2) ** 2 +
      Math.cos(radians(previous.lat)) * Math.cos(radians(point.lat)) * Math.sin(lon / 2) ** 2
    return total + 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  }, 0)
}
