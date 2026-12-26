import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import type { ActiveCardio, AppData, CardioSession } from '../domain/model'
import { routeDistance } from '../domain/route'

interface Props {
  data: AppData
  onChange: (data: AppData) => void
  onDone: () => void
}

export function Cardio({ data, onChange, onDone }: Props) {
  const [activity, setActivity] = useState<CardioSession['activity']>('Walking')
  const [now, setNow] = useState(() => Date.now())
  const [locationError, setLocationError] = useState('')
  const active = data.activeCardio
  const sessionId = active?.id
  const segmentStart = active?.segmentStart
  useEffect(() => {
    if (!sessionId || segmentStart == null) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [sessionId, segmentStart])
  const seconds = active
    ? active.elapsed +
      (active.segmentStart === null
        ? 0
        : Math.max(0, Math.floor((now - active.segmentStart) / 1000)))
    : 0
  function updateActive(next: ActiveCardio) {
    onChange({ ...data, activeCardio: next })
  }
  const details = active?.details ?? { distance: '', floors: '', level: '', notes: '' }
  function updateDetails(field: keyof typeof details, value: string) {
    if (active) updateActive({ ...active, details: { ...details, [field]: value } })
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!active) return
    const duration =
      active.elapsed +
      (active.segmentStart === null ? 0 : Math.floor((Date.now() - active.segmentStart) / 1000))
    const tracked = routeDistance(active.route)
    const { distance, floors, level, notes } = details
    const session: CardioSession = {
      id: active.id,
      activity: active.activity,
      startedAt: active.startedAt,
      duration,
      notes,
      route: active.route,
      ...(distance
        ? { distance: Number(distance) }
        : tracked > 0
          ? { distance: Math.round(tracked * 100) / 100 }
          : {}),
      ...(floors ? { floors: Number(floors) } : {}),
      ...(level ? { level: Number(level) } : {}),
    }
    onChange({ ...data, activeCardio: null, cardio: [...data.cardio, session] })
    onDone()
  }
  return (
    <section className="stack">
      <h2>Cardio training</h2>
      {!active ? (
        <>
          <label>
            Activity
            <NativeSelect
              value={activity}
              onChange={(event) => setActivity(event.target.value as CardioSession['activity'])}
            >
              <NativeSelectOption>Walking</NativeSelectOption>
              <NativeSelectOption>Running</NativeSelectOption>
              <NativeSelectOption>Stairmaster</NativeSelectOption>
            </NativeSelect>
          </label>
          <Button
            onClick={() => {
              const start = Date.now()
              setNow(start)
              onChange({
                ...data,
                activeCardio: {
                  id: crypto.randomUUID(),
                  activity,
                  startedAt: new Date(start).toISOString(),
                  elapsed: 0,
                  segmentStart: start,
                  route: [],
                  tracking: false,
                },
              })
            }}
          >
            Start session
          </Button>
        </>
      ) : (
        <form onSubmit={submit} className="stack">
          <h3>
            {active.activity} · {active.segmentStart === null ? 'Paused' : 'In progress'}
          </h3>
          <p className="text-3xl tabular-nums" role="timer">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </p>
          {active.segmentStart === null ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const start = Date.now()
                setNow(start)
                updateActive({ ...active, segmentStart: start })
              }}
            >
              Resume
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                updateActive({
                  ...active,
                  elapsed: active.elapsed + Math.floor((Date.now() - active.segmentStart!) / 1000),
                  segmentStart: null,
                })
              }
            >
              Pause
            </Button>
          )}
          {active.activity !== 'Stairmaster' && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (!navigator.geolocation) {
                    setLocationError('Location is not available on this device.')
                    return
                  }
                  setLocationError('')
                  updateActive({ ...active, tracking: !active.tracking })
                }}
              >
                {active.tracking ? 'Stop location tracking' : 'Track outdoor route'}
              </Button>
              <p className="text-sm text-muted-foreground">
                Tracked: {routeDistance(active.route).toFixed(2)} km · {active.route.length}{' '}
                location points
              </p>
              {locationError && (
                <p role="alert" className="text-destructive">
                  {locationError}
                </p>
              )}
            </>
          )}
          <details className="panel" open={Object.values(details).some(Boolean)}>
            <summary className="cursor-pointer font-medium">
              Session details <span className="font-normal text-muted-foreground">· optional</span>
            </summary>
            <div className="stack mt-4">
              <label>
                Distance (km), optional
                <Input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={details.distance}
                  onChange={(event) => updateDetails('distance', event.target.value)}
                  placeholder={routeDistance(active.route).toFixed(2)}
                />
              </label>
              {active.activity === 'Stairmaster' && (
                <>
                  <label>
                    Floors, optional
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={details.floors}
                      onChange={(event) => updateDetails('floors', event.target.value)}
                    />
                  </label>
                  <label>
                    Level, optional
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={details.level}
                      onChange={(event) => updateDetails('level', event.target.value)}
                    />
                  </label>
                </>
              )}
              <label>
                Notes
                <Textarea
                  value={details.notes}
                  onChange={(event) => updateDetails('notes', event.target.value)}
                />
              </label>
            </div>
          </details>
          <Button>Finish session</Button>
        </form>
      )}
    </section>
  )
}
