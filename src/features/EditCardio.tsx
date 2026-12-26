import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { CardioSession } from '../domain/model'

interface Props {
  session: CardioSession
  onSave: (session: CardioSession) => void
  onCancel: () => void
}
export function EditCardio({ session, onSave, onCancel }: Props) {
  const [seconds, setSeconds] = useState(String(session.duration))
  const [distance, setDistance] = useState(session.distance?.toString() ?? '')
  const [floors, setFloors] = useState(session.floors?.toString() ?? '')
  const [level, setLevel] = useState(session.level?.toString() ?? '')
  const [notes, setNotes] = useState(session.notes)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSave({
      ...session,
      duration: Number(seconds),
      distance: distance ? Number(distance) : undefined,
      floors: floors ? Number(floors) : undefined,
      level: level ? Number(level) : undefined,
      notes,
    })
  }
  return (
    <form onSubmit={submit} className="stack">
      <label>
        Duration (seconds)
        <Input
          required
          type="number"
          min="0"
          step="1"
          value={seconds}
          onChange={(event) => setSeconds(event.target.value)}
        />
      </label>
      <label>
        Distance (km)
        <Input
          type="number"
          min="0"
          step="any"
          value={distance}
          onChange={(event) => setDistance(event.target.value)}
        />
      </label>
      {session.activity === 'Stairmaster' && (
        <>
          <label>
            Floors
            <Input
              type="number"
              min="0"
              step="any"
              value={floors}
              onChange={(event) => setFloors(event.target.value)}
            />
          </label>
          <label>
            Level
            <Input
              type="number"
              min="0"
              step="any"
              value={level}
              onChange={(event) => setLevel(event.target.value)}
            />
          </label>
        </>
      )}
      <label>
        Notes
        <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      <div className="row">
        <Button>Update session</Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
