import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { eveningHour, eveningSeconds } from '../viewer/evening.ts'

const base = join(import.meta.dirname, '../web/site/evening')
const fps = 30
const frames = fps * eveningSeconds + 1

test('the movie clock follows the native sunset, including its last frame', async () => {
  const { default: minutes } = await import(pathToFileURL(join(base, 'times.js')).href)
  const expected = Array.from({ length: frames }, (_, i) => Math.floor(eveningHour(i / (frames - 1)) * 60 + 1e-8))
  assert.deepEqual(minutes, expected)
})

test('both weather layers have a matching frame for every position on the slider', () => {
  for (const view of [4, 7]) {
    for (const sky of ['gold', 'rain', 'snow']) {
      const file = sky + view + '.mp4'
      const bytes = readFileSync(join(base, 'film', file))
      // The gallery encoder writes a single video track with a front-loaded
      // index. Check its constant-rate timing table without requiring FFmpeg.
      const timing = bytes.indexOf('stts')
      const header = bytes.indexOf('mdhd')
      const data = bytes.indexOf('mdat')
      assert(header > 0 && header < timing && timing < data, file)
      assert.equal(bytes[header + 4], 0, file)
      assert.equal(bytes.readUInt32BE(timing + 8), 1, file)
      assert.equal(bytes.readUInt32BE(timing + 12), frames, file)
      assert.equal(bytes.readUInt32BE(timing + 16) * fps, bytes.readUInt32BE(header + 16), file)
      assert.equal(data - 4 + bytes.readUInt32BE(data - 4), bytes.length, file)
    }
  }
})
