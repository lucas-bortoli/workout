import { base64ToBytes, bytesToBase64 } from './base64'
/** An authenticated, versioned encrypted file. No fitness data appears in plaintext. */
export interface EncryptedVault {
  version: 1
  salt: string
  iv: string
  ciphertext: string
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const ITERATIONS = 600_000

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** Encrypt a JSON value with a fresh salt and nonce using Web Crypto. */
export async function encryptVault(value: unknown, passphrase: string): Promise<EncryptedVault> {
  if (!passphrase) throw new Error('A passphrase is required.')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(passphrase, salt)
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(JSON.stringify(value)),
  )
  return {
    version: 1,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  }
}

/** Derive one local-draft key and use a fresh AES-GCM nonce for every write. */
export async function createDraftEncryptor(
  passphrase: string,
): Promise<(value: unknown) => Promise<EncryptedVault>> {
  if (!passphrase) throw new Error('A passphrase is required.')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await deriveKey(passphrase, salt)
  return async (value: unknown) => {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoder.encode(JSON.stringify(value)),
    )
    return {
      version: 1,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
    }
  }
}

/** Decrypt and authenticate a vault. An incorrect passphrase or modified file rejects. */
export async function decryptVault(vault: EncryptedVault, passphrase: string): Promise<unknown> {
  if (vault.version !== 1) throw new Error('Unsupported encrypted data version.')
  const key = await deriveKey(passphrase, base64ToBytes(vault.salt))
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(vault.iv) },
    key,
    base64ToBytes(vault.ciphertext),
  )
  return JSON.parse(decoder.decode(plaintext)) as unknown
}
