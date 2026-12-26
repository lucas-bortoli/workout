import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { emptyData } from '../domain/model'
import * as github from './github'
import { Session } from './session'
import { encryptVault } from './vault'
import { readEncryptedDraft } from './draft-store'

vi.mock('./github', async (original) => ({
  ...(await original<typeof import('./github')>()),
  readSnapshot: vi.fn(),
  writeSnapshot: vi.fn(),
  verifyRepository: vi.fn(),
}))
const access = { owner: 'user', repository: 'data', token: 'private-token' }

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  })
  vi.resetAllMocks()
  vi.mocked(github.readSnapshot).mockResolvedValue(null)
})

describe('encrypted drafts', () => {
  it('migrates an earlier encrypted localStorage draft without exposing its contents', async () => {
    const legacy = await encryptVault(
      { access, data: emptyData(), baseSha: null },
      'secret passphrase',
    )
    localStorage.setItem('workout.encrypted-draft.v1', JSON.stringify(legacy))
    const { session } = await Session.unlock('secret passphrase')
    expect(session.data).toEqual(emptyData())
    expect(localStorage.getItem('workout.encrypted-draft.v1')).toBeNull()
    expect(await readEncryptedDraft()).toBeTruthy()
  })
  it('stores credentials and data encrypted and restores them on the same device', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    await session.update({
      ...emptyData(),
      habits: [{ id: '1', name: 'private habit', events: [] }],
    })
    const raw = (await readEncryptedDraft())!
    expect(raw).not.toContain('private habit')
    expect(raw).not.toContain('private-token')
    const restored = await Session.unlock('secret passphrase')
    expect(restored.session.data.habits[0].name).toBe('private habit')
  })

  it('keeps the newest draft when several writes are queued quickly', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    const first = session.update({
      ...emptyData(),
      habits: [{ id: '1', name: 'first', events: [] }],
    })
    const second = session.update({
      ...emptyData(),
      habits: [{ id: '2', name: 'second', events: [] }],
    })
    await Promise.all([first, second])
    const restored = await Session.unlock('secret passphrase')
    expect(restored.session.data.habits[0].name).toBe('second')
  })

  it('preserves an encrypted draft when saving fails', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    await session.update({ ...emptyData(), habits: [{ id: '1', name: 'draft', events: [] }] })
    vi.mocked(github.writeSnapshot).mockRejectedValue(new TypeError('offline'))
    await expect(session.save()).rejects.toThrow('offline')
    const restored = await Session.unlock('secret passphrase')
    expect(restored.session.data.habits[0].name).toBe('draft')
  })

  it('reopens the local draft when GitHub reports a temporary outage', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    await session.update({ ...emptyData(), habits: [{ id: '1', name: 'draft', events: [] }] })
    vi.mocked(github.readSnapshot).mockRejectedValue(new github.SnapshotUnavailableError('503'))
    const restored = await Session.unlock('secret passphrase')
    expect(restored.online).toBe(false)
    expect(restored.session.data.habits[0].name).toBe('draft')
  })

  it('allows local access when repository credentials no longer work', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    await session.update({ ...emptyData(), habits: [{ id: '1', name: 'draft', events: [] }] })
    vi.mocked(github.readSnapshot).mockRejectedValue(new github.SnapshotAccessError('revoked'))
    const restored = await Session.unlock('secret passphrase')
    expect(restored.accessError).toBe(true)
    expect(restored.session.data.habits[0].name).toBe('draft')
  })

  it('keeps the local draft accessible if a previously saved file is missing', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    await session.update({ ...emptyData(), habits: [{ id: '1', name: 'draft', events: [] }] })
    vi.mocked(github.writeSnapshot).mockResolvedValue('revision')
    await session.save()
    vi.mocked(github.readSnapshot).mockResolvedValue(null)
    const restored = await Session.unlock('secret passphrase')
    expect(restored.missingRemote).toBe(true)
    expect(restored.session.data.habits[0].name).toBe('draft')
  })

  it('replaces a stale draft when a newer shared snapshot is opened', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    await session.update({ ...emptyData(), habits: [{ id: 'local', name: 'local', events: [] }] })
    const remote = { ...emptyData(), habits: [{ id: 'remote', name: 'shared', events: [] }] }
    vi.mocked(github.readSnapshot).mockResolvedValue({
      sha: 'new',
      vault: await encryptVault(remote, 'secret passphrase'),
    })
    const reopened = await Session.unlock('secret passphrase')
    expect(reopened.session.data).toEqual(remote)
    vi.mocked(github.readSnapshot).mockRejectedValue(new github.SnapshotUnavailableError('offline'))
    const offline = await Session.unlock('secret passphrase')
    expect(offline.online).toBe(false)
    expect(offline.session.data).toEqual(remote)
  })

  it('loads the shared snapshot after a conflicting save', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    await session.update({ ...emptyData(), habits: [{ id: 'local', name: 'local', events: [] }] })
    const remote = { ...emptyData(), habits: [{ id: 'remote', name: 'shared', events: [] }] }
    vi.mocked(github.writeSnapshot).mockRejectedValue(new github.SnapshotConflictError())
    vi.mocked(github.readSnapshot).mockResolvedValue({
      sha: 'new',
      vault: await encryptVault(remote, 'secret passphrase'),
    })
    await expect(session.save()).resolves.toBe('replaced')
    expect(session.data).toEqual(remote)
  })

  it('can restore a saved snapshot using its recovery code and preserve the passphrase', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    const recoveryCode = session.recoveryCode!
    await session.update({ ...emptyData(), habits: [{ id: 'x', name: 'restored', events: [] }] })
    let savedVault: Parameters<typeof github.writeSnapshot>[1] | undefined
    vi.mocked(github.writeSnapshot).mockImplementation(async (_access, vault) => {
      savedVault = vault
      return 'revision'
    })
    await session.save()
    expect(session.hasUnsavedChanges).toBe(false)
    vi.mocked(github.readSnapshot).mockResolvedValue({ sha: 'revision', vault: savedVault! })
    const restored = await Session.unlock(recoveryCode, access)
    expect(restored.session.data.habits[0].name).toBe('restored')
    const original = await Session.unlock('secret passphrase', access)
    expect(original.session.data.habits[0].name).toBe('restored')
  })

  it('reports newer unsaved edits made while an earlier snapshot is uploading', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    let finish: (sha: string) => void = () => {}
    let uploading: () => void = () => {}
    const started = new Promise<void>((resolve) => {
      uploading = resolve
    })
    vi.mocked(github.writeSnapshot).mockImplementation(() => {
      uploading()
      return new Promise((resolve) => {
        finish = resolve
      })
    })
    const saving = session.save()
    await started
    const next = { ...emptyData(), habits: [{ id: 'h', name: 'new draft', events: [] }] }
    await session.update(next)
    finish('new-revision')
    await expect(saving).resolves.toBe('saved-with-newer-draft')
    expect(session.data).toEqual(next)
    expect(session.hasUnsavedChanges).toBe(true)
  })

  it('shares one in-flight upload when save is requested twice', async () => {
    const { session } = await Session.unlock('secret passphrase', access)
    vi.mocked(github.writeSnapshot).mockResolvedValue('revision')
    const first = session.save()
    const second = session.save()
    expect(first).toBe(second)
    await expect(first).resolves.toBe('saved')
    expect(github.writeSnapshot).toHaveBeenCalledTimes(1)
  })
})
