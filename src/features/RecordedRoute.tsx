import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/button'

const RouteMap = lazy(() => import('./RouteMap').then((module) => ({ default: module.RouteMap })))
export function RecordedRoute({ points }: { points: { lat: number; lon: number }[] }) {
  const [visible, setVisible] = useState(false)
  if (!points.length) return null
  return (
    <div className="stack">
      <p className="text-xs text-muted-foreground">
        Opening the map loads tiles from OpenStreetMap, which can infer the viewed area.
      </p>
      <Button variant="outline" onClick={() => setVisible(!visible)}>
        {visible ? 'Hide map' : 'Show route map'}
      </Button>
      {visible && (
        <>
          <Suspense fallback={<p>Loading map…</p>}>
            <RouteMap points={points} />
          </Suspense>
        </>
      )}
    </div>
  )
}
