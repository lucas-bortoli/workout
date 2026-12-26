import { expect, it } from 'vitest'
import { base64ToBytes, bytesToBase64 } from './base64'

it('round trips data larger than a single encoding chunk', () => {
  const bytes = Uint8Array.from({ length: 100_000 }, (_, index) => index % 256)
  expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
})
