export interface ExerciseDefinition {
  name: string
  bodyweight?: boolean
  notes: string
}

export const exercises: ExerciseDefinition[] = [
  { name: 'Bench press', notes: 'Keep your shoulder blades stable and lower with control.' },
  { name: 'Overhead press', notes: 'Brace your torso and press without overextending your back.' },
  { name: 'Incline dumbbell press', notes: 'Keep your feet planted and control the descent.' },
  { name: 'Lateral raise', notes: 'Raise with control and avoid swinging.' },
  { name: 'Triceps pushdown', notes: 'Keep your elbows close to your sides.' },
  { name: 'Barbell row', notes: 'Brace and keep your back neutral.' },
  { name: 'Lat pulldown', notes: 'Pull toward your upper chest without swinging.' },
  { name: 'Pull-up', bodyweight: true, notes: 'Use a controlled range of motion.' },
  { name: 'Biceps curl', notes: 'Keep your upper arms steady.' },
  { name: 'Squat', notes: 'Brace and keep your feet planted.' },
  { name: 'Leg press', notes: 'Control the descent and keep your hips supported.' },
  { name: 'Romanian deadlift', notes: 'Hinge at the hips and keep the weight close.' },
  { name: 'Leg curl', notes: 'Move through a controlled range of motion.' },
  { name: 'Calf raise', notes: 'Pause briefly at the top and bottom.' },
  { name: 'Push-up', bodyweight: true, notes: 'Keep your body in a straight line.' },
]

/** Templates are starting points; changing a session never changes these definitions. */
export const templates = [
  {
    name: 'Push',
    exercises: ['Bench press', 'Overhead press', 'Lateral raise', 'Triceps pushdown'],
  },
  { name: 'Pull', exercises: ['Barbell row', 'Lat pulldown', 'Biceps curl'] },
  { name: 'Legs', exercises: ['Squat', 'Romanian deadlift', 'Leg curl', 'Calf raise'] },
  {
    name: 'Upper',
    exercises: ['Incline dumbbell press', 'Barbell row', 'Overhead press', 'Lat pulldown'],
  },
]
