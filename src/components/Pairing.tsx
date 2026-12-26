import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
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

function parsePairing(code: string) {
  try {
    const payload: unknown = JSON.parse(code)
    const result = pairingSchema.safeParse(payload)
    return result.success ? result.data : null
  } catch {
    return null
  }
}

export function ShowPairing({ code, onClose }: { code: string; onClose: () => void }) {
  const [copyStatus, setCopyStatus] = useState('')
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code)
      setCopyStatus('Setup JSON copied.')
    } catch {
      setCopyStatus('Could not copy automatically. Select and copy the JSON below.')
    }
  }
  return (
    <section className="panel stack" aria-label="Pair another device">
      <h2>Pair another device</h2>
      <p>
        The QR code and JSON contain your repository token and passphrase. Anyone with either can
        access your data. Share them only in private.
      </p>
      <div className="self-center rounded-lg bg-white p-4">
        <QRCodeSVG value={code} size={256} level="M" />
      </div>
      <details>
        <summary className="cursor-pointer font-medium">Copy setup JSON</summary>
        <div className="stack mt-3">
          <label>
            Setup JSON
            <Textarea readOnly value={code} rows={4} onFocus={(event) => event.target.select()} />
          </label>
          <Button type="button" variant="outline" onClick={() => void copyCode()}>
            Copy JSON
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {copyStatus}
          </p>
        </div>
      </details>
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

export function PairingImport({ onPair, onClose }: ScannerProps) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  return (
    <section className="panel stack" aria-label="Paste setup JSON">
      <h2>Paste setup JSON</h2>
      <p>Paste the setup JSON copied from your other device.</p>
      <label>
        Setup JSON
        <Textarea value={code} onChange={(event) => setCode(event.target.value)} rows={5} />
      </label>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <Button
        type="button"
        onClick={() => {
          const parsed = parsePairing(code)
          if (!parsed) {
            setError('This is not valid Workout setup JSON.')
            return
          }
          onPair(parsed.passphrase, parsed.access)
        }}
      >
        Use setup JSON
      </Button>
      <Button variant="outline" type="button" onClick={onClose}>
        Cancel
      </Button>
    </section>
  )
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
            const parsed = parsePairing(result.getText())
            if (!parsed) {
              setError('This is not a Workout pairing code.')
              return
            }
            cancelled = true
            stop?.()
            callback.current(parsed.passphrase, parsed.access)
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
