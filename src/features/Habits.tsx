import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { AppData, Habit } from '../domain/model'

interface Props {
  data: AppData
  onChange: (data: AppData) => void
}

export function Habits({ data, onChange }: Props) {
  const [name, setName] = useState('')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  function addHabit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    onChange({
      ...data,
      habits: [...data.habits, { id: crypto.randomUUID(), name: name.trim(), events: [] }],
    })
    setName('')
  }
  return (
    <section className="stack">
      <h2>Habits</h2>
      <form onSubmit={addHabit} className="row">
        <label className="flex-1">
          New counter
          <Input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Counter name"
          />
        </label>
        <Button className="primary self-end">Add</Button>
      </form>
      {data.habits.length === 0 && (
        <p className="text-muted-foreground">Add a counter to track time since an event.</p>
      )}
      {data.habits.map((habit) => {
        const last = habit.events.at(-1)
        const days = last
          ? Math.max(0, Math.floor((now - new Date(last).getTime()) / 86_400_000))
          : null
        return (
          <article className="panel stack" key={habit.id}>
            <div>
              <h3>{habit.name}</h3>
              <p className="text-muted-foreground">
                {days === null
                  ? 'No events yet'
                  : `${days} ${days === 1 ? 'day' : 'days'} since last event`}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() =>
                onChange({
                  ...data,
                  habits: data.habits.map((item) =>
                    item.id === habit.id
                      ? { ...item, events: [...item.events, new Date().toISOString()] }
                      : item,
                  ),
                })
              }
            >
              Log event
            </Button>
            {habit.events.length > 0 && (
              <details>
                <summary>Event history</summary>
                <ul className="mt-2 stack">
                  {habit.events.map((date, index) => (
                    <HabitEvent
                      key={`${date}-${index}`}
                      date={date}
                      onUpdate={(updated) =>
                        onChange({
                          ...data,
                          habits: data.habits.map((item) =>
                            item.id !== habit.id
                              ? item
                              : {
                                  ...item,
                                  events: item.events
                                    .map((event, i) => (i === index ? updated : event))
                                    .sort(),
                                },
                          ),
                        })
                      }
                      onDelete={() =>
                        onChange({
                          ...data,
                          habits: data.habits.map((item) =>
                            item.id !== habit.id
                              ? item
                              : { ...item, events: item.events.filter((_, i) => i !== index) },
                          ),
                        })
                      }
                    />
                  ))}
                </ul>
              </details>
            )}
            <details>
              <summary className="cursor-pointer text-sm text-muted-foreground">
                Counter settings
              </summary>
              <Button
                variant="ghost"
                onClick={() => {
                  if (confirm(`Delete ${habit.name} and its history?`))
                    onChange({
                      ...data,
                      habits: data.habits.filter((item) => item.id !== habit.id),
                    })
                }}
              >
                Delete counter
              </Button>
            </details>
          </article>
        )
      })}
    </section>
  )
}

function HabitEvent({
  date,
  onUpdate,
  onDelete,
}: {
  date: Habit['events'][number]
  onUpdate: (date: string) => void
  onDelete: () => void
}) {
  const local = new Date(date)
  const localValue = new Date(local.getTime() - local.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
  return (
    <li className="row flex-wrap items-end">
      <label>
        Event time
        <Input
          type="datetime-local"
          value={localValue}
          onChange={(event) => {
            if (event.target.value) onUpdate(new Date(event.target.value).toISOString())
          }}
        />
      </label>
      <Button type="button" variant="ghost" onClick={onDelete}>
        Delete event
      </Button>
    </li>
  )
}
