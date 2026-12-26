import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Session } from '../data/session'
import { ShowPairing } from './Pairing'

export function DeviceSettings({ session }: { session: Session }) {
  const [showPairing, setShowPairing] = useState(false)
  const [showRecovery, setShowRecovery] = useState(false)
  return (
    <section aria-label="Device and recovery" className="mt-6 stack">
      <div className="row flex-wrap">
        {!showPairing && (
          <Button
            variant="ghost"
            disabled={!session.hasSavedSnapshot || session.hasUnsavedChanges}
            onClick={() => setShowPairing(true)}
          >
            Pair a device
          </Button>
        )}
        <Button variant="ghost" onClick={() => setShowRecovery(!showRecovery)}>
          {showRecovery ? 'Hide recovery code' : 'Show recovery code'}
        </Button>
      </div>
      {(!session.hasSavedSnapshot || session.hasUnsavedChanges) && (
        <p className="text-sm text-muted-foreground">
          Save your changes before pairing another device.
        </p>
      )}
      {showPairing && (
        <ShowPairing code={session.pairingCode()} onClose={() => setShowPairing(false)} />
      )}
      {showRecovery && (
        <div className="panel stack">
          <p>
            Keep this code somewhere private. It can unlock your saved snapshot if you forget your
            passphrase.
          </p>
          {!session.hasSavedSnapshot && (
            <p>Save to your repository first to activate this recovery code.</p>
          )}
          <code className="break-all select-all">
            {session.recoveryCode ?? 'Unavailable until you reconnect.'}
          </code>
        </div>
      )}
    </section>
  )
}
