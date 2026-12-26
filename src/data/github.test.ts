import { afterEach, describe, expect, it, vi } from 'vitest'
import { readSnapshot, SnapshotConflictError, verifyRepository, writeSnapshot } from './github'

const access = { owner: 'example', repository: 'fitness', token: 'test-token' }
const vault = { version: 1 as const, salt: 'salt', iv: 'nonce', ciphertext: 'secret' }

afterEach(() => vi.unstubAllGlobals())

describe('GitHub snapshot storage', () => {
  it('refuses a public repository during setup', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ private: false })))
    await expect(verifyRepository(access)).rejects.toThrow('must be private')
  })
  it('does not treat an inaccessible repository as an empty vault', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })))
    await expect(readSnapshot(access)).rejects.toThrow('Cannot access the repository')
  })

  it('loads a large current file by the revision returned by the contents API', async () => {
    const sha = 'a'.repeat(40)
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ sha, encoding: 'none', content: '' }))
      .mockResolvedValueOnce(
        Response.json({ encoding: 'base64', content: btoa(JSON.stringify(vault)) }),
      )
    vi.stubGlobal('fetch', fetchMock)
    await expect(readSnapshot(access)).resolves.toEqual({ sha, vault })
    expect(fetchMock.mock.calls[1][0]).toContain(`/git/blobs/${sha}`)
  })

  it('writes the whole encrypted file with the expected revision', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ content: { sha: 'new-revision' } }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(writeSnapshot(access, vault, 'old-revision')).resolves.toBe('new-revision')
    const options = fetchMock.mock.calls[0][1] as RequestInit
    const body = JSON.parse(options.body as string) as { sha: string; content: string }
    expect(body.sha).toBe('old-revision')
    expect(JSON.parse(atob(body.content))).toEqual(vault)
  })

  it('rejects a concurrent write rather than overwriting it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 409 })))
    await expect(writeSnapshot(access, vault, 'stale')).rejects.toBeInstanceOf(
      SnapshotConflictError,
    )
  })
})
