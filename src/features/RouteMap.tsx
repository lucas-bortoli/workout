import { useEffect, useRef } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'

interface Props {
  points: { lat: number; lon: number }[]
}

/** Draws a recorded route; loading tiles contacts OpenStreetMap. */
export function RouteMap({ points }: Props) {
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!container.current || !points.length) return
    const coordinates: L.LatLngTuple[] = points.map(({ lat, lon }) => [lat, lon])
    const map = L.map(container.current, { scrollWheelZoom: false })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(map)
    const route = L.polyline(coordinates, { color: '#32694b', weight: 4 }).addTo(map)
    if (coordinates.length === 1) map.setView(coordinates[0], 15)
    else map.fitBounds(route.getBounds(), { padding: [20, 20], maxZoom: 16 })
    return () => {
      map.remove()
    }
  }, [points])
  return (
    <div
      ref={container}
      role="img"
      aria-label="Map of the recorded route"
      className="h-72 w-full rounded-lg"
    />
  )
}
