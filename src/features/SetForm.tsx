import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'

interface SetFormProps {
  defaultWeight?: number
  defaultReps?: number
  initialRir?: number
  initialWarmup?: boolean
  onCancel?: () => void
  onAdd: (set: { weight: number; reps: number; rir: number; warmup: boolean }) => void
}
export function SetForm({
  defaultWeight,
  defaultReps,
  initialRir,
  initialWarmup,
  onCancel,
  onAdd,
}: SetFormProps) {
  const [weight, setWeight] = useState(defaultWeight?.toString() ?? '')
  const [reps, setReps] = useState(defaultReps?.toString() ?? '')
  const [rir, setRir] = useState(initialRir?.toString() ?? '')
  const [warmup, setWarmup] = useState(initialWarmup ?? false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onAdd({ weight: Number(weight), reps: Number(reps), rir: Number(rir), warmup })
    setRir('')
  }
  return (
    <form onSubmit={submit} className="stack">
      <div className="grid grid-cols-3 gap-2">
        <label>
          kg
          <Input
            required
            min="0"
            step="any"
            type="number"
            inputMode="decimal"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
          />
        </label>
        <label>
          Reps
          <Input
            required
            min="0"
            step="1"
            type="number"
            inputMode="numeric"
            value={reps}
            onChange={(event) => setReps(event.target.value)}
          />
        </label>
        <label>
          RiR
          <Input
            required
            min="0"
            step="1"
            type="number"
            inputMode="numeric"
            value={rir}
            onChange={(event) => setRir(event.target.value)}
          />
        </label>
      </div>
      <label className="row min-h-11 items-center">
        <Checkbox checked={warmup} onCheckedChange={(checked) => setWarmup(checked === true)} />{' '}
        Warm-up
      </label>
      <Button variant="outline">{onCancel ? 'Update set' : 'Add set'}</Button>
      {onCancel && (
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      )}
    </form>
  )
}
