import { useEffect, useRef, useState } from 'react'
import type { AppData } from '../domain/model'

interface Props {
  data: AppData
  onLocation: (id: string, lat: number, lon: number, accuracy: number) => void
}

/** Keep watching while navigating inside the app; the OS may suspend background GPS. */
export function LocationTracker({ data, onLocation }: Props) {
  const [error, setError] = useState('')
  const callback = useRef(onLocation)
  useEffect(() => {
    callback.current = onLocation
  }, [onLocation])
  const id = data.activeCardio?.id
  const tracking = data.activeCardio?.tracking
  const segmentStart = data.activeCardio?.segmentStart
  useEffect(() => {
    if (!id || !tracking || segmentStart == null || !navigator.geolocation) return
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        callback.current(
          id,
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy,
        )
        setError('')
      },
      () => setError('Could not access location. Check location permission.'),
      { enableHighAccuracy: true, maximumAge: 5000 },
    )
    return () => navigator.geolocation.clearWatch(watch)
  }, [id, tracking, segmentStart])
  return error && tracking ? (
    <p role="alert" className="mb-4 text-destructive">
      {error}
    </p>
  ) : null
}
