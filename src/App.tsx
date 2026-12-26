import { Button } from '@/components/ui/button'
import { useEffect, useRef, useState } from 'react'
import {
  Activity as ActivityIcon,
  Dumbbell,
  Footprints,
  Home,
  Settings,
  Sprout,
} from 'lucide-react'
import { Setup } from './components/Setup'
import { DeviceSettings } from './components/DeviceSettings'
import { Session } from './data/session'
import type { RepositoryAccess } from './data/github'
import type { AppData } from './domain/model'
import { Activity } from './features/Activity'
import { Cardio } from './features/Cardio'
import { Habits } from './features/Habits'
import { Measurements } from './features/Measurements'
import { RestTimer } from './features/RestTimer'
import { LocationTracker } from './features/LocationTracker'
import { Strength } from './features/Strength'
import { finishRest } from './domain/rest'
import { routeDistance } from './domain/route'

type Screen = 'home' | 'strength' | 'cardio' | 'habits' | 'activity' | 'measurements' | 'settings'
const sections = [
  {
    screen: 'strength' as const,
    title: 'Strength Training',
    description: 'Build strength, one set at a time.',
    icon: Dumbbell,
  },
  {
    screen: 'cardio' as const,
    title: 'Cardio Training',
    description: 'Find your pace and keep moving.',
    icon: Footprints,
  },
  {
    screen: 'habits' as const,
    title: 'Habits',
    description: 'Keep track of what matters to you.',
    icon: Sprout,
  },
  {
    screen: 'activity' as const,
    title: 'My Activity',
    description: 'Look back and see how far you’ve come.',
    icon: ActivityIcon,
  },
]

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [hasDraft, setHasDraft] = useState<boolean | null>(null)
  const [storageError, setStorageError] = useState('')
  useEffect(() => {
    void Session.hasLocalDraft()
      .then(setHasDraft)
      .catch(() => setStorageError('Could not open local storage. Check your browser settings.'))
  }, [])
  const [data, setData] = useState<AppData | null>(null)
  const [screen, setScreen] = useState<Screen>('home')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [editingMeasurement, setEditingMeasurement] = useState<string | undefined>()
  const [editingWorkout, setEditingWorkout] = useState<string | undefined>()
  const changeRevision = useRef(0)
  const navigation = [
    { screen: 'home' as const, title: 'Home', icon: Home },
    ...sections.map(({ screen, title, icon }) => ({
      screen,
      title:
        screen === 'strength'
          ? 'Strength'
          : screen === 'cardio'
            ? 'Cardio'
            : screen === 'activity'
              ? 'Activity'
              : title,
      icon,
    })),
  ]

  async function unlock(passphrase: string, access?: RepositoryAccess) {
    setBusy(true)
    setError('')
    try {
      const result = await Session.unlock(passphrase, access)
      setSession(result.session)
      setData(result.session.data)
      setMessage(
        result.online
          ? 'Data unlocked.'
          : result.missingRemote
            ? 'Shared snapshot missing: showing the local draft.'
            : result.accessError
              ? 'GitHub access failed: showing the local draft.'
              : 'Offline: showing the local draft.',
      )
    } catch (cause) {
      setError(
        cause instanceof Error && cause.name !== 'OperationError'
          ? cause.message
          : 'Unable to unlock. Check the passphrase and repository details.',
      )
    } finally {
      setBusy(false)
    }
  }
  function change(next: AppData) {
    if (!session) return
    const revision = ++changeRevision.current
    setData(next)
    setMessage('Saving local draft…')
    void session
      .update(next)
      .then(() => {
        if (changeRevision.current === revision)
          setMessage('Unsaved changes · saved on this device')
      })
      .catch(() =>
        setError('Could not save the local draft. Keep this page open and check device storage.'),
      )
  }
  async function save() {
    if (!session) return
    setBusy(true)
    setError('')
    try {
      const result = await session.save()
      setData(session.data)
      setMessage(
        result === 'saved'
          ? 'Saved to your repository.'
          : result === 'replaced'
            ? 'A newer shared snapshot was loaded.'
            : 'Saved an earlier snapshot. You have newer unsaved changes.',
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save. Your local draft is kept.')
    } finally {
      setBusy(false)
    }
  }
  if (storageError)
    return (
      <main className="p-6" role="alert">
        {storageError}
      </main>
    )
  if (hasDraft === null) return <main className="p-6">Opening local storage…</main>
  if (!session || !data)
    return <Setup hasDraft={hasDraft} busy={busy} error={error} onUnlock={unlock} />

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-28 pt-5 sm:px-8 sm:pb-12 sm:pt-8">
      <header className="mb-5 flex items-center justify-between gap-3 border-b pb-4">
        <div>
          <p className="eyebrow">Personal fitness</p>
          <h1 className="text-2xl font-semibold tracking-tight">Workout</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Settings"
            onClick={() => setScreen('settings')}
          >
            <Settings aria-hidden="true" size={20} />
          </Button>
          <Button disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </header>
      <nav aria-label="Main navigation" className="app-navigation">
        {navigation.map(({ screen: destination, title, icon: Icon }) => (
          <button
            key={destination}
            type="button"
            aria-label={title}
            aria-describedby={
              (destination === 'strength' && data.strength.some((item) => !item.finishedAt)) ||
              (destination === 'cardio' && data.activeCardio)
                ? `${destination}-in-progress`
                : undefined
            }
            className="nav-item"
            aria-current={
              screen === destination || (screen === 'measurements' && destination === 'activity')
                ? 'page'
                : undefined
            }
            onClick={() => {
              if (destination === 'strength') setEditingWorkout(undefined)
              setScreen(destination)
            }}
          >
            <Icon aria-hidden="true" size={20} />
            <span>{title}</span>
            {((destination === 'strength' && data.strength.some((item) => !item.finishedAt)) ||
              (destination === 'cardio' && data.activeCardio)) && (
              <span className="nav-indicator">
                <span id={`${destination}-in-progress`} className="sr-only">
                  Session in progress
                </span>
              </span>
            )}
          </button>
        ))}
      </nav>
      <div aria-live="polite" className="mb-4 min-h-5 text-xs text-muted-foreground">
        {message}
      </div>
      {error && (
        <p role="alert" className="mb-5 text-destructive">
          {error}
        </p>
      )}
      <RestTimer
        data={data}
        onFinish={(setId, startedAt, now) => {
          const current = session.data
          if (current.activeRest?.setId === setId && current.activeRest.startedAt === startedAt)
            change(finishRest(current, now))
        }}
      />
      <LocationTracker
        data={data}
        onLocation={(id, lat, lon, accuracy) => {
          const current = session.data
          const active = current.activeCardio
          if (
            !active ||
            active.id !== id ||
            !active.tracking ||
            active.segmentStart === null ||
            accuracy > 100
          )
            return
          const point = { lat, lon }
          const previous = active.route.at(-1)
          if (previous && routeDistance([previous, point]) < 0.003) return
          change({ ...current, activeCardio: { ...active, route: [...active.route, point] } })
        }}
      />
      {(screen === 'measurements' || screen === 'settings') && (
        <Button
          variant="ghost"
          className="mb-4 self-start"
          onClick={() => setScreen(screen === 'measurements' ? 'activity' : 'home')}
        >
          ← {screen === 'measurements' ? 'Activity' : 'Home'}
        </Button>
      )}
      {screen === 'home' && (
        <section aria-label="Activities" className="grid grid-cols-2 gap-3">
          {sections.map(({ screen: destination, title, description, icon: Icon }, index) => (
            <Button
              key={title}
              variant="outline"
              className={`h-auto items-start justify-start flex flex-col whitespace-normal p-5 text-left ${index > 1 ? 'col-span-2' : 'min-h-44'}`}
              onClick={() => {
                if (destination === 'strength') setEditingWorkout(undefined)
                setScreen(destination)
              }}
            >
              <Icon aria-hidden="true" size={22} />
              <strong className="mt-5">{title}</strong>
              <span className="mt-1 text-sm text-muted-foreground">{description}</span>
            </Button>
          ))}
        </section>
      )}
      {screen === 'settings' && (
        <>
          <h2>Settings</h2>
          <DeviceSettings session={session} />
        </>
      )}
      {screen === 'strength' && (
        <Strength data={data} onChange={change} initialWorkoutId={editingWorkout} />
      )}
      {screen === 'cardio' && (
        <Cardio data={data} onChange={change} onDone={() => setScreen('activity')} />
      )}
      {screen === 'habits' && <Habits data={data} onChange={change} />}
      {screen === 'activity' && (
        <Activity
          data={data}
          onChange={change}
          onMeasure={(id) => {
            setEditingMeasurement(id)
            setScreen('measurements')
          }}
          onEditWorkout={(id) => {
            setEditingWorkout(id)
            setScreen('strength')
          }}
        />
      )}
      {screen === 'measurements' && (
        <Measurements
          data={data}
          onChange={change}
          initial={data.measurements.find((item) => item.id === editingMeasurement)}
          onDone={() => setScreen('activity')}
        />
      )}
    </main>
  )
}
export default App
