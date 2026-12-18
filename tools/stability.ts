// Exercise the actual display path, including clouds, fog, bloom and grading.
// A still camera makes any change between settled frames easy to measure.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import type { WalkHooks } from '../viewer/main.ts'
import { imageError } from './image-error.ts'
import { capture } from './offscreen.ts'
import { views } from './views.ts'

declare const __native: {
  sys: {
    key(key: string, code: string, down: 0 | 1, repeat: number, modifiers: number): void
    shot(path: string): void
  }
}

function replay(hold: number, files: string[]): WalkHooks {
  return {
    hour: 12,
    before(t) {
      if (t && t % hold === 0) {
        __native.sys.key('KeyN', 'KeyN', 1, 0, 0)
        __native.sys.key('KeyN', 'KeyN', 0, 0, 0)
      }
    },
    after(t, _pose, hour, renderer, cut) {
      const first = t % hold === 0
      const stats = Reflect.get(renderer, 'hybridStats')
      if (hour !== (Math.floor(t / hold) % 2 ? 0 : 12)) throw Error('Unexpected hour at ' + t)
      if (
        !stats?.active ||
        cut !== first ||
        (first ? stats.historyFrames !== 1 : !(stats.historyFrames > 1))
      )
        throw Error('Unexpected lighting history at ' + t)
      if (t && (stats.blasBuilds || stats.tlasBuilt || stats.tlasRefit))
        throw Error('Lighting rebuilt geometry at ' + t)
      if (files[t]) __native.sys.shot(files[t]!)
    },
  }
}

const hold = 32
const frames = hold * 4
const start = 12
// Leave the final draw of each hold free to present the last screenshot.
const end = hold - 2
const view = views['royal-mile']
assert(view)
const out = join(import.meta.dirname, '../out')
mkdirSync(out, { recursive: true })
const folder = mkdtempSync(join(out, 'settle-'))
const files = Array.from({ length: frames }, (_, t) => {
  const i = t % hold
  return i === 0 || (i >= start && i <= end) ? join(folder, t + '.png') : ''
})
try {
  capture({ name: 'stability', size: '512x288', view, frames, sequence: true }, replay, hold, files)
  const read = (t: number) => PNG.sync.read(readFileSync(files[t]!))
  let last: PNG | undefined
  for (let t = 0; t < frames; t += hold) {
    const first = read(t)
    let previous = read(t + start)
    let change = 0
    for (let i = start + 1; i <= end; i++) {
      const next = read(t + i)
      change += imageError(previous, next).mae
      previous = next
    }
    const settling = imageError(first, previous).mae
    if (last) {
      const old = imageError(first, last).mae
      assert(settling < old, 'The first frame still resembles the previous time of day')
    }
    const hour = (t / hold) % 2 ? 'Night' : 'Day'
    console.log(hour, { firstToSettled: settling, meanFrameChange: change / (end - start) })
    last = previous
  }
} finally {
  rmSync(folder, { recursive: true, force: true })
}
