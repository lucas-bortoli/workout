import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { AppData } from '../domain/model'
import { EditCardio } from './EditCardio'
import { RecordedRoute } from './RecordedRoute'
import { ProgressCharts } from './ProgressCharts'

interface Props {
  data: AppData
  onChange: (data: AppData) => void
  onMeasure: (id?: string) => void
  onEditWorkout: (id: string) => void
}

export function Activity({ data, onChange, onMeasure, onEditWorkout }: Props) {
  const [editingCardio, setEditingCardio] = useState<string | null>(null)
  const [view, setView] = useState<'history' | 'progress'>('history')
  const [filter, setFilter] = useState<'all' | 'strength' | 'cardio' | 'measurements'>('all')
  return (
    <section className="stack">
      <div className="row flex-wrap items-center justify-between">
        <h2>My activity</h2>
        <Button onClick={() => onMeasure()}>Log measurement</Button>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Activity view">
        <Button
          variant={view === 'history' ? 'default' : 'outline'}
          aria-pressed={view === 'history'}
          onClick={() => setView('history')}
        >
          History
        </Button>
        <Button
          variant={view === 'progress' ? 'default' : 'outline'}
          aria-pressed={view === 'progress'}
          onClick={() => setView('progress')}
        >
          Progress
        </Button>
      </div>
      {view === 'progress' ? (
        <ProgressCharts data={data} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2" aria-label="Filter history">
            {(['all', 'strength', 'cardio', 'measurements'] as const).map((item) => (
              <Button
                key={item}
                size="sm"
                variant={filter === item ? 'secondary' : 'ghost'}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item === 'all' ? 'All' : item.charAt(0).toUpperCase() + item.slice(1)}
              </Button>
            ))}
          </div>
          {(filter === 'all' || filter === 'strength') && (
            <>
              <h3>Strength</h3>
              {data.strength.length === 0 && (
                <p className="text-muted-foreground">No workouts yet.</p>
              )}
              {[...data.strength].reverse().map((workout) => (
                <article className="panel stack" key={workout.id}>
                  <div className="row justify-between">
                    <strong>{workout.name}</strong>
                    <span>{new Date(workout.startedAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {workout.finishedAt ? 'Completed' : 'In progress'} ·{' '}
                    {workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0)}{' '}
                    sets
                  </p>
                  <details>
                    <summary className="cursor-pointer text-sm font-medium">
                      Workout details
                    </summary>
                    <div className="stack mt-3">
                      {workout.exercises.map((exercise) => (
                        <p key={exercise.id}>
                          {exercise.name}:{' '}
                          {exercise.sets
                            .map((set) => `${set.weight} kg × ${set.reps}`)
                            .join(', ') || 'No sets'}
                        </p>
                      ))}
                      <div className="row">
                        <Button variant="outline" onClick={() => onEditWorkout(workout.id)}>
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            if (confirm('Delete this workout?'))
                              onChange({
                                ...data,
                                strength: data.strength.filter((item) => item.id !== workout.id),
                              })
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </details>
                </article>
              ))}
            </>
          )}
          {(filter === 'all' || filter === 'cardio') && (
            <>
              <h3>Cardio</h3>
              {data.cardio.length === 0 && (
                <p className="text-muted-foreground">No cardio sessions yet.</p>
              )}
              {[...data.cardio].reverse().map((session) => (
                <article className="panel stack" key={session.id}>
                  <strong>{session.activity}</strong>
                  <p>
                    {new Date(session.startedAt).toLocaleDateString()} ·{' '}
                    {Math.round(session.duration / 60)} min
                    {session.distance !== undefined ? ` · ${session.distance} km` : ''}
                  </p>
                  <details open={editingCardio === session.id ? true : undefined}>
                    <summary className="cursor-pointer text-sm font-medium">
                      Session details
                    </summary>
                    <div className="stack mt-3">
                      {session.notes && <p>{session.notes}</p>}
                      {editingCardio === session.id ? (
                        <EditCardio
                          session={session}
                          onCancel={() => setEditingCardio(null)}
                          onSave={(updated) => {
                            onChange({
                              ...data,
                              cardio: data.cardio.map((item) =>
                                item.id === updated.id ? updated : item,
                              ),
                            })
                            setEditingCardio(null)
                          }}
                        />
                      ) : (
                        <div className="row">
                          <Button variant="outline" onClick={() => setEditingCardio(session.id)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              if (confirm('Delete this cardio session?'))
                                onChange({
                                  ...data,
                                  cardio: data.cardio.filter((item) => item.id !== session.id),
                                })
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      )}
                      <RecordedRoute points={session.route} />
                    </div>
                  </details>
                </article>
              ))}
            </>
          )}
          {(filter === 'all' || filter === 'measurements') && (
            <>
              <h3>Measurements</h3>
              {data.measurements.length === 0 && (
                <p className="text-muted-foreground">No measurements yet.</p>
              )}
              {[...data.measurements].reverse().map((measurement) => (
                <article className="panel stack" key={measurement.id}>
                  <strong>{new Date(measurement.date).toLocaleDateString()}</strong>
                  <p>
                    {Object.entries(measurement.values)
                      .map(
                        ([name, value]) => `${name}: ${value} ${name === 'weight' ? 'kg' : 'cm'}`,
                      )
                      .join(' · ')}
                  </p>
                  <div className="row">
                    <Button variant="outline" onClick={() => onMeasure(measurement.id)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (confirm('Delete these measurements?'))
                          onChange({
                            ...data,
                            measurements: data.measurements.filter(
                              (item) => item.id !== measurement.id,
                            ),
                          })
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </article>
              ))}
            </>
          )}
        </>
      )}
    </section>
  )
}
