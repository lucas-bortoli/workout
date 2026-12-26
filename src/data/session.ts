import { z } from 'zod'
import { readEncryptedDraft, writeEncryptedDraft } from './draft-store'
import { appDataSchema, emptyData } from '../domain/model'
import type { AppData } from '../domain/model'
import {
  readSnapshot,
  SnapshotAccessError,
  SnapshotConflictError,
  SnapshotUnavailableError,
  verifyRepository,
  writeSnapshot,
} from './github'
import type { RepositoryAccess } from './github'
import { createDraftEncryptor, decryptVault } from './vault'
import type { EncryptedVault } from './vault'
import { createKeychain, decryptSnapshot, encryptSnapshot, keychainSchema } from './snapshot-crypto'

const localSchema = z.object({
  access: z.object({ owner: z.string(), repository: z.string(), token: z.string() }),
  data: appDataSchema,
  baseSha: z.string().nullable(),
  keychain: keychainSchema.optional(),
  recoveryActive: z.boolean().optional(),
  dirty: z.boolean().optional(),
})
type LocalState = z.infer<typeof localSchema>
type SaveResult = 'saved' | 'saved-with-newer-draft' | 'replaced'

class SnapshotMissingError extends Error {}

/** Owns the encrypted local draft and its corresponding remote revision. */
export class Session {
  private state: LocalState
  private readonly passphrase: string
  private readonly draftEncryptor: Promise<(value: unknown) => Promise<EncryptedVault>>
  private writeQueue: Promise<void> = Promise.resolve()
  private pendingSave: Promise<SaveResult> | null = null
  private revision = 0
  private constructor(passphrase: string, initial: LocalState) {
    this.passphrase = passphrase
    this.state = initial
    this.draftEncryptor = createDraftEncryptor(passphrase)
  }

  static async hasLocalDraft(): Promise<boolean> {
    return (await readEncryptedDraft()) !== null
  }

  static async unlock(
    passphrase: string,
    access?: RepositoryAccess,
  ): Promise<{
    session: Session
    online: boolean
    accessError?: boolean
    missingRemote?: boolean
  }> {
    const local = await readEncryptedDraft()
    let state: LocalState
    if (local && !access) {
      state = localSchema.parse(await decryptVault(JSON.parse(local) as EncryptedVault, passphrase))
    } else {
      if (!access || !access.owner || !access.repository || !access.token)
        throw new Error('Repository details and a token are required.')
      await verifyRepository(access)
      state = { access, data: emptyData(), baseSha: null }
    }
    const session = new Session(passphrase, state)
    try {
      await session.refresh()
      if (local && access && session.state.baseSha === null)
        throw new Error('No saved snapshot was found. The existing local draft has been kept.')
      if (!local && session.state.baseSha === null && passphrase.length < 12)
        throw new Error('Choose a passphrase of at least 12 characters for a new vault.')
      if (!session.state.keychain)
        session.state = { ...session.state, keychain: await createKeychain(passphrase) }
      await session.persist()
      return { session, online: true }
    } catch (error) {
      // Never mistake invalid credentials or corrupt remote data for an offline startup.
      if (
        !local ||
        access ||
        (!(error instanceof SnapshotUnavailableError) &&
          !(error instanceof SnapshotAccessError) &&
          !(error instanceof SnapshotMissingError))
      )
        throw error
      if (!session.state.keychain) {
        session.state = { ...session.state, keychain: await createKeychain(passphrase) }
        await session.persist()
      }
      return {
        session,
        online: false,
        accessError: error instanceof SnapshotAccessError,
        missingRemote: error instanceof SnapshotMissingError,
      }
    }
  }

  get data(): AppData {
    return this.state.data
  }

  /** Return secrets for an explicitly requested, short-lived device-pairing code. */
  pairingCode(): string {
    return JSON.stringify({
      kind: 'workout-pairing',
      version: 1,
      access: this.state.access,
      passphrase: this.passphrase,
    })
  }

  /** The recovery code is sensitive and should only be shown on explicit request. */
  get recoveryCode(): string | undefined {
    return this.state.keychain?.recoveryCode
  }
  get hasSavedSnapshot(): boolean {
    return this.state.recoveryActive === true
  }
  get hasUnsavedChanges(): boolean {
    return this.state.dirty !== false
  }

  /** Queue encrypted draft writes in order so slower encryption cannot overwrite newer work. */
  update(data: AppData): Promise<void> {
    this.state = { ...this.state, data, dirty: true }
    this.revision += 1
    return this.persist()
  }

  private persist(): Promise<void> {
    const snapshot = structuredClone(this.state)
    this.writeQueue = this.writeQueue
      .catch(() => {})
      .then(async () => {
        const vault = await (await this.draftEncryptor)(snapshot)
        await writeEncryptedDraft(JSON.stringify(vault))
      })
    return this.writeQueue
  }

  /** Load a changed shared snapshot and discard a draft based on an older revision. */
  async refresh(): Promise<boolean> {
    const remote = await readSnapshot(this.state.access)
    if (!remote) {
      if (this.state.baseSha !== null)
        throw new SnapshotMissingError(
          'The shared snapshot is missing. The local draft has been kept.',
        )
      return false
    }
    if (remote.sha === this.state.baseSha) return false
    if (remote.vault.version === 2) {
      const { data, keychain } = await decryptSnapshot(remote.vault, this.passphrase)
      this.state = {
        ...this.state,
        data,
        keychain,
        baseSha: remote.sha,
        recoveryActive: true,
        dirty: false,
      }
    } else {
      const data = appDataSchema.parse(await decryptVault(remote.vault, this.passphrase))
      const keychain = await createKeychain(this.passphrase)
      this.state = {
        ...this.state,
        data,
        keychain,
        baseSha: remote.sha,
        recoveryActive: false,
        dirty: false,
      }
    }
    return true
  }

  /** Upload one complete snapshot. On conflict, the shared version takes priority. */
  save(): Promise<SaveResult> {
    if (this.pendingSave) return this.pendingSave
    this.pendingSave = this.saveSnapshot().finally(() => {
      this.pendingSave = null
    })
    return this.pendingSave
  }

  private async saveSnapshot(): Promise<SaveResult> {
    await this.writeQueue
    const revision = this.revision
    const data = structuredClone(this.state.data)
    if (!this.state.keychain)
      throw new Error('The recovery key is not ready. Reopen the app and try again.')
    const vault = await encryptSnapshot(data, this.state.keychain)
    try {
      await verifyRepository(this.state.access)
      const sha = await writeSnapshot(this.state.access, vault, this.state.baseSha)
      this.state = {
        ...this.state,
        baseSha: sha,
        recoveryActive: true,
        dirty: this.revision !== revision,
      }
      await this.persist()
      return this.revision === revision ? 'saved' : 'saved-with-newer-draft'
    } catch (error) {
      if (!(error instanceof SnapshotConflictError)) throw error
      const replaced = await this.refresh()
      if (!replaced)
        throw new Error(
          'GitHub rejected the save. Your local draft has been kept; check repository settings and token permissions.',
        )
      await this.persist()
      return 'replaced'
    }
  }
}
