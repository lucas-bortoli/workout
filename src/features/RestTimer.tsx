import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { REST_DURATION_SECONDS } from '../domain/rest'
import type { AppData } from '../domain/model'
import { beep } from './rest-sound'

interface Props {
  data: AppData
  onFinish: (setId: string, startedAt: number, now: number) => void
}
export function RestTimer({ data, onFinish }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const latest = useRef(onFinish)
  const milestone = useRef(0)
  useEffect(() => {
    latest.current = onFinish
  }, [onFinish])
  const rest = data.activeRest
  const startedAt = rest?.startedAt
  const setId = rest?.setId
  useEffect(() => {
    if (startedAt === undefined || !setId) return
    milestone.current = Math.floor(Math.max(0, Date.now() - startedAt) / 15_000)
    const tick = () => {
      const current = Date.now()
      const elapsed = Math.floor(Math.max(0, current - startedAt) / 1000)
      setNow(current)
      const nextMilestone = Math.floor(elapsed / 15)
      if (nextMilestone > milestone.current) {
        milestone.current = nextMilestone
        beep(elapsed >= REST_DURATION_SECONDS)
      }
      if (elapsed >= REST_DURATION_SECONDS) {
        window.clearInterval(id)
        latest.current(setId!, startedAt!, current)
      }
    }
    const id = window.setInterval(tick, 250)
    tick()
    return () => window.clearInterval(id)
  }, [startedAt, setId])
  if (!rest) return null
  const elapsed = Math.min(
    REST_DURATION_SECONDS,
    Math.max(0, Math.floor((now - rest.startedAt) / 1000)),
  )
  return (
    <div
      className="panel row sticky top-2 z-20 mb-5 items-center justify-between shadow-sm"
      role="timer"
    >
      <span>
        Rest: {elapsed} / {REST_DURATION_SECONDS} seconds
      </span>
      <Button variant="outline" onClick={() => onFinish(rest.setId, rest.startedAt, Date.now())}>
        End rest
      </Button>
    </div>
  )
}
