const DATABASE = 'workout-private'
const STORE = 'drafts'
const KEY = 'current'
const LEGACY_KEY = 'workout.encrypted-draft.v1'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('Could not open local draft storage.'))
    request.onblocked = () => reject(new Error('Local draft storage is blocked by another tab.'))
  })
}

/** Read an encrypted draft, including the earlier localStorage format if present. */
export async function readEncryptedDraft(): Promise<string | null> {
  const db = await openDatabase()
  try {
    const value = await new Promise<unknown>((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('Could not read the local draft.'))
    })
    if (value !== undefined && typeof value !== 'string')
      throw new Error('The local draft has an invalid format.')
    return value ?? localStorage.getItem(LEGACY_KEY)
  } finally {
    db.close()
  }
}

/** Atomically replace the encrypted draft after its IndexedDB transaction completes. */
export async function writeEncryptedDraft(value: string): Promise<void> {
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite')
      transaction.objectStore(STORE).put(value, KEY)
      transaction.oncomplete = () => resolve()
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Could not save the local draft.'))
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Could not save the local draft.'))
    })
    // Delete the legacy copy only after the new transaction commits.
    try {
      localStorage.removeItem(LEGACY_KEY)
    } catch {
      // The IndexedDB commit is already durable; a stale legacy copy is harmless.
    }
  } finally {
    db.close()
  }
}
