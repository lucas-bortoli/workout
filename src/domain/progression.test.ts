import { expect, it } from 'vitest'
import { suggestNextSet } from './progression'

it('suggests reps or weight only when the previous set had reserve', () => {
  const set = { id: 'set', weight: 40, reps: 8, rir: 2, warmup: false }
  expect(suggestNextSet(set)).toEqual({ weight: 40, reps: 9 })
  expect(suggestNextSet({ ...set, reps: 12 })).toEqual({ weight: 42.5, reps: 12 })
  expect(suggestNextSet({ ...set, reps: 12 }, true)).toEqual({ weight: 40, reps: 13 })
  expect(suggestNextSet({ ...set, rir: 0 })).toEqual({ weight: 40, reps: 8 })
})
