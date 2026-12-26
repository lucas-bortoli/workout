import { bytesToBase64, base64ToBytes } from './base64'
import type { EncryptedVault } from './vault'
import { snapshotSchema } from './snapshot-crypto'
import type { SnapshotVault } from './snapshot-crypto'

export interface RepositoryAccess {
  owner: string
  repository: string
  token: string
}

export interface RemoteSnapshot {
  sha: string
  vault: EncryptedVault | SnapshotVault
}

const FILE_PATH = 'workout-vault.json'

/** A transient server failure for which the encrypted local draft remains usable. */
export class SnapshotUnavailableError extends Error {}

/** The repository or token can no longer be accessed. */
export class SnapshotAccessError extends Error {}

function checkUnavailable(response: Response): void {
  if (
    response.status === 429 ||
    response.status >= 500 ||
    (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')
  ) {
    throw new SnapshotUnavailableError(`GitHub is temporarily unavailable (${response.status}).`)
  }
}

function headers(token: string): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

async function request(url: string, options: RequestInit): Promise<Response> {
  try {
    return await fetch(url, options)
  } catch {
    throw new SnapshotUnavailableError('Could not connect to GitHub.')
  }
}

function endpoint(access: RepositoryAccess): string {
  if (
    !/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(access.owner) ||
    !/^[\w.-]+$/.test(access.repository)
  ) {
    throw new Error('Enter a valid GitHub owner and repository name.')
  }
  return `https://api.github.com/repos/${encodeURIComponent(access.owner)}/${encodeURIComponent(access.repository)}`
}

/** Verify that setup points to a private repository accessible with this token. */
export async function verifyRepository(access: RepositoryAccess): Promise<void> {
  const response = await request(endpoint(access), {
    headers: headers(access.token),
    cache: 'no-store',
  })
  if (!response.ok)
    throw new Error('Cannot access the repository. Check its name and token permissions.')
  const body: unknown = await response.json()
  if (typeof body !== 'object' || body === null || !('private' in body) || body.private !== true) {
    throw new Error('The data repository must be private.')
  }
}

function parseVault(value: unknown): EncryptedVault | SnapshotVault {
  if (typeof value !== 'object' || value === null)
    throw new Error('The remote file is not a valid vault.')
  const candidate = value as Record<string, unknown>
  if (candidate.version === 2) return snapshotSchema.parse(value)
  if (
    candidate.version !== 1 ||
    typeof candidate.salt !== 'string' ||
    typeof candidate.iv !== 'string' ||
    typeof candidate.ciphertext !== 'string'
  ) {
    throw new Error('The remote file is not a supported vault.')
  }
  return { version: 1, salt: candidate.salt, iv: candidate.iv, ciphertext: candidate.ciphertext }
}

/** Read the complete current snapshot; null means the file does not yet exist. */
export async function readSnapshot(access: RepositoryAccess): Promise<RemoteSnapshot | null> {
  const repoUrl = endpoint(access)
  const response = await request(`${repoUrl}/contents/${FILE_PATH}`, {
    headers: { ...headers(access.token), Accept: 'application/vnd.github.object+json' },
    cache: 'no-store',
  })
  checkUnavailable(response)
  if (response.status === 404) {
    // GitHub also returns 404 for inaccessible private repositories.
    const repository = await request(repoUrl, { headers: headers(access.token), cache: 'no-store' })
    checkUnavailable(repository)
    if (!repository.ok)
      throw new SnapshotAccessError(
        'Cannot access the repository. Check its name and token permissions.',
      )
    return null
  }
  if (response.status === 401 || response.status === 403)
    throw new SnapshotAccessError(
      'Cannot access the repository. Check its name and token permissions.',
    )
  if (!response.ok) throw new Error(`Could not read the snapshot (GitHub ${response.status}).`)
  const body: unknown = await response.json()
  if (
    typeof body !== 'object' ||
    body === null ||
    !('sha' in body) ||
    typeof body.sha !== 'string' ||
    !('content' in body) ||
    typeof body.content !== 'string'
  ) {
    throw new Error('GitHub returned an unsupported snapshot response.')
  }
  let content = body.content
  if ('encoding' in body && body.encoding === 'none') {
    if (!/^[a-f\d]{40,64}$/i.test(body.sha))
      throw new Error('GitHub returned an invalid snapshot revision.')
    // Contents responses omit the body above 1 MB. Read the current blob by the
    // returned SHA, so a concurrent change cannot mix metadata and contents.
    const blob = await request(`${repoUrl}/git/blobs/${body.sha}`, {
      headers: headers(access.token),
      cache: 'no-store',
    })
    checkUnavailable(blob)
    if (!blob.ok) throw new Error(`Could not read the snapshot (GitHub ${blob.status}).`)
    const largeBody: unknown = await blob.json()
    if (
      typeof largeBody !== 'object' ||
      largeBody === null ||
      !('content' in largeBody) ||
      typeof largeBody.content !== 'string'
    ) {
      throw new Error('GitHub returned an unsupported snapshot response.')
    }
    content = largeBody.content
  }
  const json = new TextDecoder().decode(base64ToBytes(content.replace(/\s/g, '')))
  return { sha: body.sha, vault: parseVault(JSON.parse(json) as unknown) }
}

/** Commit one complete encrypted file, rejecting stale revisions through GitHub's SHA check. */
export async function writeSnapshot(
  access: RepositoryAccess,
  vault: EncryptedVault | SnapshotVault,
  expectedSha: string | null,
): Promise<string> {
  const payload = JSON.stringify(vault)
  const content = bytesToBase64(new TextEncoder().encode(payload))
  const response = await request(`${endpoint(access)}/contents/${FILE_PATH}`, {
    method: 'PUT',
    headers: { ...headers(access.token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'chore: save encrypted workout snapshot',
      content,
      ...(expectedSha ? { sha: expectedSha } : {}),
    }),
  })
  if (response.status === 409 || response.status === 422) throw new SnapshotConflictError()
  if (!response.ok) throw new Error(`Could not save the snapshot (GitHub ${response.status}).`)
  const body: unknown = await response.json()
  if (
    typeof body !== 'object' ||
    body === null ||
    !('content' in body) ||
    typeof body.content !== 'object' ||
    body.content === null ||
    !('sha' in body.content) ||
    typeof body.content.sha !== 'string'
  ) {
    throw new Error('GitHub did not return the saved snapshot revision.')
  }
  return body.content.sha
}

export class SnapshotConflictError extends Error {
  constructor() {
    super('The shared snapshot changed. Reload it before saving.')
    this.name = 'SnapshotConflictError'
  }
}
