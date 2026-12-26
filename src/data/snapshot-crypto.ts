import { base64ToBytes, bytesToBase64 } from './base64'
import { z } from 'zod'
import { appDataSchema } from '../domain/model'
import type { AppData } from '../domain/model'
import { decryptVault, encryptVault } from './vault'

const vaultSchema = z.object({
  version: z.literal(1),
  salt: z.string(),
  iv: z.string(),
  ciphertext: z.string(),
})
export const snapshotSchema = z.object({
  version: z.literal(2),
  primary: vaultSchema,
  recovery: vaultSchema,
  iv: z.string(),
  ciphertext: z.string(),
})
export const keychainSchema = z.object({
  key: z.string(),
  recoveryCode: z.string(),
  primary: vaultSchema,
  recovery: vaultSchema,
})
export type SnapshotVault = z.infer<typeof snapshotSchema>
export type Keychain = z.infer<typeof keychainSchema>

async function importKey(encoded: string): Promise<CryptoKey> {
  const raw = base64ToBytes(encoded)
  if (raw.length !== 32) throw new Error('The snapshot key is invalid.')
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

/** Create a random data key, wrapped independently by the passphrase and recovery code. */
export async function createKeychain(passphrase: string): Promise<Keychain> {
  const key = bytesToBase64(crypto.getRandomValues(new Uint8Array(32)))
  const recoveryCode = bytesToBase64(crypto.getRandomValues(new Uint8Array(32)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
  const [primary, recovery] = await Promise.all([
    encryptVault({ key }, passphrase),
    encryptVault({ key }, recoveryCode),
  ])
  return { key, recoveryCode, primary, recovery }
}

/** Encrypt a complete data snapshot without changing its existing recovery slots. */
export async function encryptSnapshot(data: AppData, keychain: Keychain): Promise<SnapshotVault> {
  const key = await importKey(keychain.key)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plaintext = new TextEncoder().encode(
    JSON.stringify({ data, recoveryCode: keychain.recoveryCode }),
  )
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)
  return {
    version: 2,
    primary: keychain.primary,
    recovery: keychain.recovery,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  }
}

/** Unlock a snapshot with either its passphrase or its recovery code. */
export async function decryptSnapshot(
  vault: SnapshotVault,
  secret: string,
): Promise<{ data: AppData; keychain: Keychain }> {
  let wrapped: unknown
  try {
    wrapped = await decryptVault(vault.primary, secret)
  } catch {
    wrapped = await decryptVault(vault.recovery, secret)
  }
  const { key: rawKey } = z.object({ key: z.string() }).parse(wrapped)
  const key = await importKey(rawKey)
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(vault.iv) },
    key,
    base64ToBytes(vault.ciphertext),
  )
  const content = z
    .object({ data: appDataSchema, recoveryCode: z.string().min(1) })
    .parse(JSON.parse(new TextDecoder().decode(plaintext)) as unknown)
  return {
    data: content.data,
    keychain: {
      key: rawKey,
      recoveryCode: content.recoveryCode,
      primary: vault.primary,
      recovery: vault.recovery,
    },
  }
}
