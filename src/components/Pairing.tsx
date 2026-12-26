import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import type { RepositoryAccess } from '../data/github'

const pairingSchema = z.object({
  kind: z.literal('workout-pairing'),
  version: z.literal(1),
  passphrase: z.string().min(1),
  access: z.object({
    owner: z.string().min(1),
    repository: z.string().min(1),
    token: z.string().min(1),
  }),
})

export function ShowPairing({ code, onClose }: { code: string; onClose: () => void }) {
  return (
    <section className="panel stack" aria-label="Pair another device">
      <h2>Pair another device</h2>
      <p>
        This code contains your repository token and passphrase. Anyone who scans it can access your
        data. Show it only in private.
      </p>
      <div className="self-center rounded-lg bg-white p-4">
        <QRCodeSVG value={code} size={256} level="M" />
      </div>
      <Button variant="outline" onClick={onClose}>
        Hide code
      </Button>
    </section>
  )
}

interface ScannerProps {
  onPair: (passphrase: string, access: RepositoryAccess) => void
  onClose: () => void
}
export function PairingScanner({ onPair, onClose }: ScannerProps) {
  const video = useRef<HTMLVideoElement>(null)
  const callback = useRef(onPair)
  const [error, setError] = useState('')
  useEffect(() => {
    callback.current = onPair
  }, [onPair])
  useEffect(() => {
    let cancelled = false
    let stop: (() => void) | undefined
    async function scan() {
      try {
        const { BrowserQRCodeReader } = await import('@zxing/browser')
        if (cancelled || !video.current) return
        const reader = new BrowserQRCodeReader()
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } }, audio: false },
          video.current,
          (result) => {
            if (!result || cancelled) return
            try {
              const payload: unknown = JSON.parse(result.getText())
              const parsed = pairingSchema.safeParse(payload)
              if (!parsed.success) {
                setError('This is not a Workout pairing code.')
                return
              }
              cancelled = true
              stop?.()
              callback.current(parsed.data.passphrase, parsed.data.access)
            } catch {
              setError('This is not a Workout pairing code.')
            }
          },
        )
        stop = () => controls.stop()
        if (cancelled) stop()
      } catch {
        if (!cancelled)
          setError('Could not open the camera. Check camera permission and try again.')
      }
    }
    void scan()
    return () => {
      cancelled = true
      stop?.()
    }
  }, [])
  return (
    <section className="panel stack">
      <h2>Scan pairing code</h2>
      <p>Point your camera at the code shown on your other device.</p>
      <video ref={video} className="w-full rounded-lg" playsInline muted />
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <Button variant="outline" type="button" onClick={onClose}>
        Cancel
      </Button>
    </section>
  )
}
