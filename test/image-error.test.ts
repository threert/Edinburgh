import assert from 'node:assert/strict'
import test from 'node:test'
import { imageError } from '../tools/image-error.ts'

test('image error includes the last partial block and excludes alpha', () => {
  const a = { width: 9, height: 1, data: new Uint8Array(36) }
  const b = { ...a, data: a.data.slice() }
  b.data[3] = 255
  assert.deepEqual(imageError(a, b), { mae: 0, rmse: 0, ssim: 1 })
  b.data[32] = 27
  const result = imageError(a, b)
  assert.equal(result.mae, 1)
  assert.equal(result.rmse, Math.sqrt(27))
  assert(result.ssim > 0.5 && result.ssim < 1)
  assert.deepEqual(result, imageError(b, a))
  assert.throws(() => imageError(a, { ...b, height: 2 }), /equal-sized/)
})
