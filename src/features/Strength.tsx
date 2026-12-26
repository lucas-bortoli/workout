import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useState } from 'react'
import { prepareRestSound } from './rest-sound'
import { SetForm } from './SetForm'
import { exercises, templates } from '../domain/exercises'
import { suggestNextSet } from '../domain/progression'
import type { AppData, StrengthWorkout } from '../domain/model'

interface Props {
  data: AppData
  onChange: (data: AppData) => void
  initialWorkoutId?: string
}

function makeWorkout(name: string, names: string[]): StrengthWorkout {
  return {
    id: crypto.randomUUID(),
    name,
    startedAt: new Date().toISOString(),
    exercises: names.map((exercise) => ({ id: crypto.randomUUID(), name: exercise, sets: [] })),
  }
}

export function Strength({ data, onChange, initialWorkoutId }: Props) {
  const [selected, setSelected] = useState<string | null>(
    initialWorkoutId ?? data.strength.find((workout) => !workout.finishedAt)?.id ?? null,
  )
  const [editingSet, setEditingSet] = useState<string | null>(null)
  const [soundError, setSoundError] = useState(false)
  const [swappingExercise, setSwappingExercise] = useState<string | null>(null)
  const [replacement, setReplacement] = useState(exercises[0].name)
  const [newExercise, setNewExercise] = useState(exercises[0].name)
  const workout = data.strength.find((item) => item.id === selected)

  function update(workout: StrengthWorkout) {
    onChange({
      ...data,
      strength: data.strength.map((item) => (item.id === workout.id ? workout : item)),
    })
  }
  function start(name: string, names: string[]) {
    const item = makeWorkout(name, names)
    onChange({ ...data, strength: [...data.strength, item] })
    setSelected(item.id)
  }

  if (!workout)
    return (
      <section className="stack">
        <h2>Strength training</h2>
        <p className="text-muted-foreground">
          Pick a template to start. You can change the exercises as you go.
        </p>
        {data.strength
          .filter((item) => !item.finishedAt)
          .map((item) => (
            <Button variant="outline" key={item.id} onClick={() => setSelected(item.id)}>
              Resume {item.name}
            </Button>
          ))}
        {templates.map((template) => (
          <Button
            variant="outline"
            className="h-auto flex-col items-start justify-start whitespace-normal text-left"
            key={template.name}
            onClick={() => start(template.name, template.exercises)}
          >
            <strong>{template.name}</strong>
            <span className="mt-1 block text-sm text-muted-foreground">
              {template.exercises.join(' · ')}
            </span>
          </Button>
        ))}
      </section>
    )

  return (
    <section className="stack">
      {soundError && (
        <p role="alert" className="text-destructive">
          Sound is unavailable; the rest timer will still run.
        </p>
      )}
      <div className="row justify-between">
        <div>
          <h2>{workout.name}</h2>
          <p className="text-muted-foreground">
            {new Date(workout.startedAt).toLocaleDateString()}
          </p>
        </div>
        <Button variant="outline" onClick={() => setSelected(null)}>
          Templates
        </Button>
      </div>
      {workout.exercises.map((exercise, index) => {
        const definition = exercises.find((item) => item.name === exercise.name)
        const prior = [...data.strength]
          .reverse()
          .filter((item) => item.id !== workout.id)
          .flatMap((item) => item.exercises)
          .find((item) => item.name === exercise.name && item.sets.some((set) => !set.warmup))
        const last = prior?.sets.filter((set) => !set.warmup).at(-1)
        const suggestion = last ? suggestNextSet(last, definition?.bodyweight) : undefined
        const latestWeight = [...data.measurements].reverse().find((item) => item.values.weight)
          ?.values.weight
        return (
          <article key={exercise.id} className="panel">
            <details open={index === 0}>
              <summary className="cursor-pointer">
                <h3 className="inline">{exercise.name}</h3>
                <span className="ml-2 text-sm text-muted-foreground">
                  {exercise.sets.length} {exercise.sets.length === 1 ? 'set' : 'sets'}
                  {last ? ` · Last: ${last.weight} kg × ${last.reps}` : ''}
                </span>
              </summary>
              <div className="stack mt-4">
                <p className="text-sm text-muted-foreground">{definition?.notes}</p>
                <details>
                  <summary className="cursor-pointer text-sm text-muted-foreground">
                    Exercise actions
                  </summary>
                  <div className="row flex-wrap mt-2">
                    <Button
                      variant="ghost"
                      aria-label={`Move ${exercise.name} up`}
                      disabled={index === 0}
                      onClick={() => {
                        const items = [...workout.exercises]
                        ;[items[index - 1], items[index]] = [items[index], items[index - 1]]
                        update({ ...workout, exercises: items })
                      }}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      aria-label={`Move ${exercise.name} down`}
                      disabled={index === workout.exercises.length - 1}
                      onClick={() => {
                        const items = [...workout.exercises]
                        ;[items[index + 1], items[index]] = [items[index], items[index + 1]]
                        update({ ...workout, exercises: items })
                      }}
                    >
                      ↓
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={data.activeRest?.exerciseId === exercise.id}
                      onClick={() => {
                        setReplacement(exercise.name)
                        setSwappingExercise(exercise.id)
                      }}
                    >
                      Swap
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={data.activeRest?.exerciseId === exercise.id}
                      aria-label={`Remove ${exercise.name}`}
                      onClick={() => {
                        if (!exercise.sets.length || confirm('Remove this exercise and its sets?'))
                          update({
                            ...workout,
                            exercises: workout.exercises.filter((item) => item.id !== exercise.id),
                          })
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </details>
                {swappingExercise === exercise.id && (
                  <div className="row flex-wrap">
                    <label>
                      Replacement
                      <NativeSelect
                        value={replacement}
                        onChange={(event) => setReplacement(event.target.value)}
                      >
                        {exercises.map((item) => (
                          <NativeSelectOption key={item.name}>{item.name}</NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </label>
                    <Button
                      variant="outline"
                      className="self-end"
                      onClick={() => {
                        if (
                          replacement === exercise.name ||
                          !exercise.sets.length ||
                          confirm('Swapping removes the sets recorded for this exercise. Continue?')
                        ) {
                          if (replacement !== exercise.name)
                            update({
                              ...workout,
                              exercises: workout.exercises.map((item) =>
                                item.id === exercise.id
                                  ? { ...item, name: replacement, sets: [] }
                                  : item,
                              ),
                            })
                          setSwappingExercise(null)
                        }
                      }}
                    >
                      Swap exercise
                    </Button>
                    <Button
                      variant="ghost"
                      className="self-end"
                      onClick={() => setSwappingExercise(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
                {last && (
                  <p className="text-sm text-muted-foreground">
                    Last: {last.weight} kg × {last.reps}, {last.rir} RiR. Suggested:{' '}
                    {suggestion?.weight} kg × {suggestion?.reps}.
                  </p>
                )}
                {exercise.sets.map((set, setIndex) =>
                  editingSet === set.id ? (
                    <SetForm
                      key={set.id}
                      defaultWeight={set.weight}
                      defaultReps={set.reps}
                      initialRir={set.rir}
                      initialWarmup={set.warmup}
                      onCancel={() => setEditingSet(null)}
                      onAdd={(edited) => {
                        update({
                          ...workout,
                          exercises: workout.exercises.map((item) =>
                            item.id !== exercise.id
                              ? item
                              : {
                                  ...item,
                                  sets: item.sets.map((entry) =>
                                    entry.id === set.id ? { ...entry, ...edited } : entry,
                                  ),
                                },
                          ),
                        })
                        setEditingSet(null)
                      }}
                    />
                  ) : (
                    <div key={set.id} className="row flex-wrap items-center text-sm">
                      <span>
                        Set {setIndex + 1}: {set.weight} kg × {set.reps} · {set.rir} RiR
                        {set.warmup ? ' · warm-up' : ''}
                        {set.restSeconds !== undefined ? ` · ${set.restSeconds}s rest` : ''}
                      </span>
                      <Button variant="ghost" type="button" onClick={() => setEditingSet(set.id)}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        className=""
                        disabled={!!data.activeRest}
                        onClick={() => {
                          setSoundError(false)
                          void prepareRestSound().catch(() => setSoundError(true))
                          onChange({
                            ...data,
                            activeRest: {
                              startedAt: Date.now(),
                              workoutId: workout.id,
                              exerciseId: exercise.id,
                              setId: set.id,
                            },
                          })
                        }}
                      >
                        Rest
                      </Button>
                      <Button
                        variant="ghost"
                        className=""
                        disabled={data.activeRest?.setId === set.id}
                        onClick={() =>
                          update({
                            ...workout,
                            exercises: workout.exercises.map((item) =>
                              item.id !== exercise.id
                                ? item
                                : {
                                    ...item,
                                    sets: item.sets.filter((entry) => entry.id !== set.id),
                                  },
                            ),
                          })
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  ),
                )}
                <SetForm
                  defaultWeight={definition?.bodyweight ? latestWeight : suggestion?.weight}
                  defaultReps={suggestion?.reps}
                  onAdd={(set) =>
                    update({
                      ...workout,
                      exercises: workout.exercises.map((item) =>
                        item.id !== exercise.id
                          ? item
                          : { ...item, sets: [...item.sets, { ...set, id: crypto.randomUUID() }] },
                      ),
                    })
                  }
                />
              </div>
            </details>
          </article>
        )
      })}
      <details className="panel">
        <summary className="cursor-pointer font-medium">Add exercise</summary>
        <div className="row mt-3">
          <label className="flex-1">
            Exercise
            <NativeSelect
              value={newExercise}
              onChange={(event) => setNewExercise(event.target.value)}
            >
              {exercises.map((exercise) => (
                <NativeSelectOption key={exercise.name}>{exercise.name}</NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <Button
            variant="outline"
            className="self-end"
            onClick={() =>
              update({
                ...workout,
                exercises: [
                  ...workout.exercises,
                  { id: crypto.randomUUID(), name: newExercise, sets: [] },
                ],
              })
            }
          >
            Add
          </Button>
        </div>
      </details>
      <Button
        onClick={() => {
          if (!workout.finishedAt) update({ ...workout, finishedAt: new Date().toISOString() })
          setSelected(null)
        }}
      >
        {workout.finishedAt ? 'Done editing' : 'Finish workout'}
      </Button>
    </section>
  )
}
