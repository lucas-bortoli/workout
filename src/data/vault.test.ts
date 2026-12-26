import { describe, expect, it } from 'vitest'
import { createDraftEncryptor, decryptVault, encryptVault } from './vault'

describe('encrypted vault', () => {
  it('round trips data without exposing it and uses fresh randomness', async () => {
    const value = { workouts: [{ note: 'private workout' }] }
    const first = await encryptVault(value, 'a long passphrase')
    const second = await encryptVault(value, 'a long passphrase')
    expect(JSON.stringify(first)).not.toContain('private workout')
    expect(first.ciphertext).not.toBe(second.ciphertext)
    await expect(decryptVault(first, 'a long passphrase')).resolves.toEqual(value)
  })

  it('rejects a wrong passphrase and modified ciphertext', async () => {
    const vault = await encryptVault({ value: 42 }, 'correct')
    await expect(decryptVault(vault, 'wrong')).rejects.toThrow()
    const ciphertext = vault.ciphertext.slice(0, -4) + 'AAAA'
    await expect(decryptVault({ ...vault, ciphertext }, 'correct')).rejects.toThrow()
  })

  it('uses a fresh nonce for each local draft while reusing the derived key', async () => {
    const encrypt = await createDraftEncryptor('correct horse')
    const first = await encrypt({ revision: 1 })
    const second = await encrypt({ revision: 2 })
    expect(first.salt).toBe(second.salt)
    expect(first.iv).not.toBe(second.iv)
    await expect(decryptVault(second, 'correct horse')).resolves.toEqual({ revision: 2 })
  })
})
