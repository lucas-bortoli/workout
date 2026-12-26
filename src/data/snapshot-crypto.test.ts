import { expect, it } from 'vitest'
import { emptyData } from '../domain/model'
import { createKeychain, decryptSnapshot, encryptSnapshot } from './snapshot-crypto'

it('unlocks the same complete snapshot with either secret, but rejects an incorrect secret', async () => {
  const keychain = await createKeychain('correct passphrase')
  const data = { ...emptyData(), habits: [{ id: 'h', name: 'private', events: [] }] }
  const snapshot = await encryptSnapshot(data, keychain)
  expect(JSON.stringify(snapshot)).not.toContain('private')
  await expect(decryptSnapshot(snapshot, 'correct passphrase')).resolves.toMatchObject({ data })
  await expect(decryptSnapshot(snapshot, keychain.recoveryCode)).resolves.toMatchObject({ data })
  await expect(decryptSnapshot(snapshot, 'incorrect')).rejects.toThrow()
})
