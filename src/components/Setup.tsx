import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useState } from 'react'
import type { FormEvent } from 'react'
import type { RepositoryAccess } from '../data/github'
import { PairingScanner } from './Pairing'

interface Props {
  hasDraft: boolean
  busy: boolean
  error: string
  onUnlock: (passphrase: string, access?: RepositoryAccess) => void
}

export function Setup({ hasDraft, busy, error, onUnlock }: Props) {
  const [passphrase, setPassphrase] = useState('')
  const [owner, setOwner] = useState('')
  const [repository, setRepository] = useState('')
  const [token, setToken] = useState('')
  const [scanning, setScanning] = useState(false)
  const [connectAnother, setConnectAnother] = useState(false)
  const needsCredentials = !hasDraft || connectAnother

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onUnlock(
      passphrase,
      needsCredentials
        ? { owner: owner.trim(), repository: repository.trim(), token: token.trim() }
        : undefined,
    )
  }

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <p className="eyebrow">Your personal fitness tracker</p>
      <h1 className="mt-3 text-4xl font-semibold">Workout</h1>
      <p className="mt-4 text-muted-foreground">
        {needsCredentials
          ? 'Connect your private GitHub repository to get started.'
          : 'Unlock your data to continue.'}
      </p>
      {hasDraft && (
        <Button
          type="button"
          variant="ghost"
          className="mt-4"
          onClick={() => setConnectAnother(!connectAnother)}
        >
          {connectAnother ? 'Use local draft' : 'Recover or connect with repository details'}
        </Button>
      )}
      {scanning && (
        <PairingScanner
          onClose={() => setScanning(false)}
          onPair={(secret, access) => {
            setPassphrase(secret)
            setOwner(access.owner)
            setRepository(access.repository)
            setToken(access.token)
            setScanning(false)
          }}
        />
      )}
      {needsCredentials && !scanning && (
        <Button type="button" variant="outline" className="mt-6" onClick={() => setScanning(true)}>
          Scan setup code
        </Button>
      )}
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        {needsCredentials && (
          <>
            <label>
              GitHub owner
              <Input
                required
                autoComplete="username"
                value={owner}
                onChange={(event) => setOwner(event.target.value)}
              />
            </label>
            <label>
              Repository name
              <Input
                required
                value={repository}
                onChange={(event) => setRepository(event.target.value)}
              />
            </label>
            <label>
              GitHub access token
              <Input
                required
                type="password"
                autoComplete="off"
                value={token}
                onChange={(event) => setToken(event.target.value)}
              />
            </label>
            <p className="text-sm text-muted-foreground">
              Use a fine-grained token with contents read and write access to your private data
              repository.
            </p>
          </>
        )}
        <label>
          Passphrase or recovery code
          <Input
            required
            type="password"
            autoComplete={hasDraft ? 'current-password' : 'new-password'}
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
          />
        </label>
        {needsCredentials && (
          <p className="text-sm text-muted-foreground">
            Use a strong passphrase for new data, or your passphrase or recovery code for an
            existing snapshot.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button disabled={busy}>
          {busy ? 'Unlocking…' : needsCredentials ? 'Connect' : 'Unlock'}
        </Button>
      </form>
    </main>
  )
}
