import type { StrengthSet } from './model'

/** Suggest a small progression from a previous working set; users may edit it. */
export function suggestNextSet(
  previous: StrengthSet,
  bodyweight = false,
): { weight: number; reps: number } {
  if (previous.rir < 2) return { weight: previous.weight, reps: previous.reps }
  if (previous.reps >= 12 && !bodyweight)
    return { weight: previous.weight + 2.5, reps: previous.reps }
  return { weight: previous.weight, reps: previous.reps + 1 }
}
