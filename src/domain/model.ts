import { z } from 'zod'

const setSchema = z.object({
  id: z.string(),
  weight: z.number().nonnegative(),
  reps: z.number().int().nonnegative(),
  rir: z.number().int().nonnegative(),
  warmup: z.boolean(),
  restSeconds: z.number().nonnegative().optional(),
})
const exerciseSchema = z.object({ id: z.string(), name: z.string(), sets: z.array(setSchema) })
const strengthSchema = z.object({
  id: z.string(),
  name: z.string(),
  startedAt: z.string(),
  finishedAt: z.string().optional(),
  exercises: z.array(exerciseSchema),
})
const pointSchema = z.object({ lat: z.number(), lon: z.number() })
const cardioSchema = z.object({
  id: z.string(),
  activity: z.enum(['Walking', 'Running', 'Stairmaster']),
  startedAt: z.string(),
  duration: z.number().nonnegative(),
  distance: z.number().nonnegative().optional(),
  floors: z.number().nonnegative().optional(),
  level: z.number().nonnegative().optional(),
  notes: z.string(),
  route: z.array(pointSchema),
})
const activeCardioSchema = z.object({
  id: z.string(),
  activity: z.enum(['Walking', 'Running', 'Stairmaster']),
  startedAt: z.string(),
  elapsed: z.number().nonnegative(),
  segmentStart: z.number().nullable(),
  route: z.array(pointSchema),
  tracking: z.boolean(),
  details: z
    .object({ distance: z.string(), floors: z.string(), level: z.string(), notes: z.string() })
    .optional(),
})
const restSchema = z.object({
  workoutId: z.string(),
  exerciseId: z.string(),
  setId: z.string(),
  startedAt: z.number(),
})
export const measurementNames = [
  'weight',
  'waist',
  'chest',
  'hips',
  'leftArm',
  'rightArm',
  'leftThigh',
  'rightThigh',
] as const
const measurementsSchema = z.object({
  id: z.string(),
  date: z.string(),
  values: z.partialRecord(z.enum(measurementNames), z.number().positive()),
})
const habitSchema = z.object({ id: z.string(), name: z.string(), events: z.array(z.string()) })

export const appDataSchema = z.object({
  version: z.literal(1),
  strength: z.array(strengthSchema),
  cardio: z.array(cardioSchema),
  activeCardio: activeCardioSchema.nullable().optional(),
  activeRest: restSchema.nullable().optional(),
  measurements: z.array(measurementsSchema),
  habits: z.array(habitSchema),
})
export type AppData = z.infer<typeof appDataSchema>
export type StrengthWorkout = z.infer<typeof strengthSchema>
export type StrengthSet = z.infer<typeof setSchema>
export type CardioSession = z.infer<typeof cardioSchema>
export type ActiveCardio = z.infer<typeof activeCardioSchema>
export type Measurement = z.infer<typeof measurementsSchema>
export type Habit = z.infer<typeof habitSchema>

/** Returns a fresh, empty personal data set. */
export function emptyData(): AppData {
  return { version: 1, strength: [], cardio: [], measurements: [], habits: [] }
}
