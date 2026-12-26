import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { measurementNames } from '../domain/model'
import type { AppData, Measurement } from '../domain/model'

interface Props {
  data: AppData
  onChange: (data: AppData) => void
  onDone: () => void
  initial?: Measurement
}
const labels: Record<(typeof measurementNames)[number], string> = {
  weight: 'Weight (kg)',
  waist: 'Waist (cm)',
  chest: 'Chest (cm)',
  hips: 'Hips (cm)',
  leftArm: 'Left upper arm (cm)',
  rightArm: 'Right upper arm (cm)',
  leftThigh: 'Left thigh (cm)',
  rightThigh: 'Right thigh (cm)',
}

export function Measurements({ data, onChange, onDone, initial }: Props) {
  const [values, setValues] = useState<Partial<Record<(typeof measurementNames)[number], string>>>(
    () =>
      Object.fromEntries(
        Object.entries(initial?.values ?? {}).map(([name, value]) => [name, String(value)]),
      ),
  )
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result: Measurement['values'] = {}
    for (const name of measurementNames) {
      const value = values[name]
      if (value) result[name] = Number(value)
    }
    if (
      !Object.keys(result).length ||
      Object.values(result).some((value) => !Number.isFinite(value) || value <= 0)
    ) {
      setError('Enter at least one positive measurement.')
      return
    }
    const entry = {
      id: initial?.id ?? crypto.randomUUID(),
      date: initial?.date ?? new Date().toISOString(),
      values: result,
    }
    onChange({
      ...data,
      measurements: initial
        ? data.measurements.map((item) => (item.id === initial.id ? entry : item))
        : [...data.measurements, entry],
    })
    onDone()
  }
  return (
    <section className="stack">
      <h2>{initial ? 'Edit measurements' : 'Log measurements'}</h2>
      <p className="text-muted-foreground">Fill in only the measurements you have.</p>
      <form onSubmit={submit} className="stack">
        {measurementNames.slice(0, 2).map((name) => (
          <label key={name}>
            {labels[name]}
            <Input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              value={values[name] ?? ''}
              onChange={(event) => setValues({ ...values, [name]: event.target.value })}
            />
          </label>
        ))}
        <details open={measurementNames.slice(2).some((name) => Boolean(initial?.values[name]))}>
          <summary className="cursor-pointer font-medium">More measurements</summary>
          <div className="stack mt-4">
            {measurementNames.slice(2).map((name) => (
              <label key={name}>
                {labels[name]}
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="any"
                  value={values[name] ?? ''}
                  onChange={(event) => setValues({ ...values, [name]: event.target.value })}
                />
              </label>
            ))}
          </div>
        </details>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <Button>{initial ? 'Update measurements' : 'Add measurements'}</Button>
      </form>
    </section>
  )
}
