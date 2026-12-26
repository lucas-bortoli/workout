import { expect, it } from 'vitest'
import { emptyData } from './model'
import { finishRest } from './rest'

it('records a skipped rest on the correct set and leaves other data intact', () => {
  const data = {
    ...emptyData(),
    activeRest: { workoutId: 'w', exerciseId: 'e', setId: 's', startedAt: 1000 },
    strength: [
      {
        id: 'w',
        name: 'Push',
        startedAt: '',
        exercises: [
          {
            id: 'e',
            name: 'Bench press',
            sets: [{ id: 's', weight: 30, reps: 8, rir: 2, warmup: false }],
          },
        ],
      },
    ],
  }
  const result = finishRest(data, 32_500)
  expect(result.strength[0].exercises[0].sets[0].restSeconds).toBe(31)
  expect(result.activeRest).toBeNull()
  expect(data.strength[0].exercises[0].sets[0]).not.toHaveProperty('restSeconds')
})
