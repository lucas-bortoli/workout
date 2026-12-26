import type { AppData } from './model'

export const REST_DURATION_SECONDS = 120

/** Records elapsed rest on its set and clears the running timer. */
export function finishRest(data: AppData, now: number): AppData {
  const rest = data.activeRest
  if (!rest) return data
  const seconds = Math.max(
    0,
    Math.min(REST_DURATION_SECONDS, Math.floor((now - rest.startedAt) / 1000)),
  )
  return {
    ...data,
    activeRest: null,
    strength: data.strength.map((workout) =>
      workout.id !== rest.workoutId
        ? workout
        : {
            ...workout,
            exercises: workout.exercises.map((exercise) =>
              exercise.id !== rest.exerciseId
                ? exercise
                : {
                    ...exercise,
                    sets: exercise.sets.map((set) =>
                      set.id === rest.setId ? { ...set, restSeconds: seconds } : set,
                    ),
                  },
            ),
          },
    ),
  }
}
