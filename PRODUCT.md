# Product vision

A personal workout and fitness tracker for one person. It is a PWA accessible on iOS Safari and desktop, with shared data. Phone use centers on quick workout logging; desktop use centers on reviewing history and progress. Both devices can access the same data. The app uses metric units.

The goal is to make consistent logging easy and make progress visible over time. The first version includes strength training, cardio, body measurements, habits, and progress charts. It starts fresh; importing data is not needed.

The visual style should feel calm and follow the device's light or dark setting.

## Home

The home screen presents a grid:

```text
[Strength Training] [Cardio Training]
[Habits]
[My Activity]
```

My Activity contains history and charts, with a prominent action to log body measurements.

## Strength training

- Choose a workout template when ready to train. There is no enforced schedule; push–pull–legs–rest–upper–legs–rest is an example of a preferred cycle.
- Templates are defined in code, not edited through the app. In a session, exercises can be added, removed, swapped, and reordered without changing the template.
- Select exercises from a built-in library. Add sets dynamically; there is no predetermined set count.
- Record weight, reps, warm-up status, and reps in reserve (RiR) for every set. Show previous-session results, form notes, and editable weight and rep recommendations based on prior sessions and progressive overload.
- For bodyweight exercises, prefill body weight from the latest body-weight measurement and allow it to be changed for the workout. Added weight and assistance can wait until later.
- Start rest timers manually. The default is two minutes for every exercise, using 15-second intervals. Give sound feedback every 15 seconds and a more noticeable sound when finished, without interrupting the music player. Allow ending rest immediately and record the actual rested duration.

## Cardio

- Separate sessions for walking, running, and stairmaster; start a timer while exercising and allow pause and resume.
- Record duration and optional notes. Allow optional stairmaster details such as floors and level.
- Track distance and show a route map for outdoor walks and runs. Allow manual distance entry or correction, including for treadmill sessions.

## Measurements and habits

- Record body weight, waist, chest, hips, upper arms, and thighs. Record left and right arms and thighs separately. Each entry can include only the measurements available at that time.
- Create custom counters showing the time since an event. Logging an event resets its counter and preserves event history. Trends beyond the current elapsed time are not required initially.

## History and progress

- My Activity brings together workout and measurement history and progress charts. Past entries can be edited or deleted.
- Strength charts include weight lifted over time, reps at a given weight, and estimated one-rep max. Include charts for cardio and body measurements.
- No reminders or notifications are required.

## Platform questions to validate

- Check iOS Safari/PWA limitations for rest timer sounds, music playback, screen lock, and background behavior. The desired behavior is not yet verified.
- Check location tracking and route-map behavior on iOS, especially when the app is backgrounded or the screen is locked.
- See [TECHNOLOGY.md](TECHNOLOGY.md) for stack decisions.
