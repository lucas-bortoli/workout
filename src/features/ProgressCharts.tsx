import { useState } from 'react'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { measurementNames } from '../domain/model'
import type { AppData } from '../domain/model'

type Point = { date: string; value: number }
function Chart({ points, unit }: { points: Point[]; unit: string }) {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date))
  if (!sorted.length)
    return <p className="text-sm text-muted-foreground">No matching entries yet.</p>
  const values = sorted.map((point) => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const spread = max - min || 1
  const plot = sorted
    .map(
      (point, index) =>
        `${sorted.length === 1 ? 50 : 5 + (index * 90) / (sorted.length - 1)},${90 - ((point.value - min) * 80) / spread}`,
    )
    .join(' ')
  return (
    <div>
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={`${sorted.length} entries, from ${min} to ${max} ${unit}`}
        className="h-40 w-full overflow-visible"
        preserveAspectRatio="none"
      >
        <polyline
          points={plot}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        {sorted.map((point, index) => (
          <circle
            key={`${point.date}-${index}`}
            cx={sorted.length === 1 ? 50 : 5 + (index * 90) / (sorted.length - 1)}
            cy={90 - ((point.value - min) * 80) / spread}
            r="1.2"
            fill="currentColor"
          />
        ))}
      </svg>
      <p className="text-sm text-muted-foreground">
        {min}–{max} {unit} · {sorted.length} entries
      </p>
      <p className="text-xs text-muted-foreground">
        {new Date(sorted[0].date).toLocaleDateString()} –{' '}
        {new Date(sorted[sorted.length - 1].date).toLocaleDateString()}
      </p>
      <details className="mt-2 text-sm">
        <summary>View chart values</summary>
        <ul>
          {sorted.map((point, index) => (
            <li key={`${point.date}-${index}`}>
              {new Date(point.date).toLocaleDateString()}: {point.value} {unit}
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}

export function ProgressCharts({ data }: { data: AppData }) {
  const names = [
    ...new Set(
      data.strength.flatMap((workout) => workout.exercises.map((exercise) => exercise.name)),
    ),
  ].sort()
  const [exerciseName, setExerciseName] = useState('')
  const [strengthMetric, setStrengthMetric] = useState<'weight' | 'reps' | 'oneRepMax'>('weight')
  const [weightFilter, setWeightFilter] = useState('')
  const [measurement, setMeasurement] = useState<(typeof measurementNames)[number]>('weight')
  const [cardioMetric, setCardioMetric] = useState<'duration' | 'distance'>('duration')
  const chosenExercise = names.includes(exerciseName) ? exerciseName : names[0]
  const weights = [
    ...new Set(
      data.strength.flatMap((workout) =>
        workout.exercises
          .filter((exercise) => exercise.name === chosenExercise)
          .flatMap((exercise) =>
            exercise.sets.filter((set) => !set.warmup).map((set) => set.weight),
          ),
      ),
    ),
  ].sort((a, b) => a - b)
  const chosenWeight =
    weights.includes(Number(weightFilter)) && weightFilter !== ''
      ? Number(weightFilter)
      : weights[0]
  const strength = data.strength.flatMap((workout) =>
    workout.exercises
      .filter((exercise) => exercise.name === chosenExercise)
      .flatMap((exercise) =>
        exercise.sets
          .filter(
            (set) => !set.warmup && (strengthMetric !== 'reps' || set.weight === chosenWeight),
          )
          .map((set) => ({
            date: workout.startedAt,
            value:
              strengthMetric === 'weight'
                ? set.weight
                : strengthMetric === 'reps'
                  ? set.reps
                  : Math.round(set.weight * (1 + set.reps / 30) * 10) / 10,
          })),
      ),
  )
  const measurements = data.measurements.flatMap((entry) =>
    entry.values[measurement] === undefined
      ? []
      : [{ date: entry.date, value: entry.values[measurement]! }],
  )
  const cardio = data.cardio.flatMap((session) =>
    cardioMetric === 'distance' && session.distance === undefined
      ? []
      : [
          {
            date: session.startedAt,
            value:
              cardioMetric === 'duration'
                ? Math.round(session.duration / 6) / 10
                : session.distance!,
          },
        ],
  )
  return (
    <section className="stack">
      <h3>Progress charts</h3>
      <div className="panel stack">
        <h4>Strength</h4>
        <div className="row flex-wrap">
          <label>
            Exercise
            <NativeSelect
              value={chosenExercise ?? ''}
              onChange={(event) => setExerciseName(event.target.value)}
            >
              {names.length === 0 && (
                <NativeSelectOption value="">No exercises yet</NativeSelectOption>
              )}
              {names.map((name) => (
                <NativeSelectOption key={name}>{name}</NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <label>
            Metric
            <NativeSelect
              value={strengthMetric}
              onChange={(event) => setStrengthMetric(event.target.value as typeof strengthMetric)}
            >
              <NativeSelectOption value="weight">Weight</NativeSelectOption>
              <NativeSelectOption value="reps">Reps</NativeSelectOption>
              <NativeSelectOption value="oneRepMax">Estimated one-rep max</NativeSelectOption>
            </NativeSelect>
          </label>
          {strengthMetric === 'reps' && (
            <label>
              Weight (kg)
              <NativeSelect
                value={chosenWeight ?? ''}
                onChange={(event) => setWeightFilter(event.target.value)}
              >
                {weights.map((weight) => (
                  <NativeSelectOption key={weight} value={weight}>
                    {weight}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
          )}
        </div>
        <Chart points={strength} unit={strengthMetric === 'reps' ? 'reps' : 'kg'} />
        {strengthMetric === 'oneRepMax' && (
          <p className="text-xs text-muted-foreground">Estimate uses weight × (1 + reps / 30).</p>
        )}
      </div>
      <div className="panel stack">
        <h4>Cardio</h4>
        <label>
          Metric
          <NativeSelect
            value={cardioMetric}
            onChange={(event) => setCardioMetric(event.target.value as typeof cardioMetric)}
          >
            <NativeSelectOption value="duration">Duration</NativeSelectOption>
            <NativeSelectOption value="distance">Distance</NativeSelectOption>
          </NativeSelect>
        </label>
        <Chart points={cardio} unit={cardioMetric === 'duration' ? 'min' : 'km'} />
      </div>
      <div className="panel stack">
        <h4>Body measurements</h4>
        <label>
          Measurement
          <NativeSelect
            value={measurement}
            onChange={(event) => setMeasurement(event.target.value as typeof measurement)}
          >
            {measurementNames.map((name) => (
              <NativeSelectOption key={name} value={name}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <Chart points={measurements} unit={measurement === 'weight' ? 'kg' : 'cm'} />
      </div>
    </section>
  )
}
