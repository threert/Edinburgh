import assert from 'node:assert/strict'
import test from 'node:test'
import { changeError, imageError } from '../tools/image-error.ts'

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

test('each camera and time contributes equally to the report', async () => {
  const { meanScore } = await import('../tools/lighting-report.ts')
  const dark = { mae: 2, rmse: 4, ssim: 0.9 }
  const bright = { mae: 8, rmse: 12, ssim: 0.7 }
  assert.deepEqual(meanScore([dark, bright]), { mae: 5, rmse: 8, ssim: 0.8 })
})

test('change error preserves signed motion and ignores a fixed color bias and alpha', () => {
  const pixel = (v: number, alpha = 255) => ({
    width: 1, height: 1, data: Uint8Array.of(v, v, v, alpha),
  })
  assert.equal(changeError(pixel(1), pixel(29, 0), pixel(10), pixel(38)), 0)
  assert.equal(changeError(pixel(1), pixel(1), pixel(38), pixel(10)), 28)
  assert.equal(changeError(pixel(0), pixel(255), pixel(255), pixel(0)), 510)
  const a = pixel(0)
  const b = { width: 2, height: 1, data: new Uint8Array(8) }
  for (const [left, right, first, last] of [[b, a, a, a], [a, b, a, a], [a, a, a, b], [b, b, a, a]] as const)
    assert.throws(() => changeError(left, right, first, last), /equal-sized/)
})
