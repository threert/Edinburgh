// Two real light switches at a fixed time. Both changes share the same
// camera and geometry. Compare the first and thirteenth frames to one path
// reference for each state, without resetting the renderer from the test.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { WalkHooks } from '../viewer/main.ts'
import { capture, type Resolution } from './offscreen.ts'
import { captureName, type ManualLights } from './lighting-report.ts'
import type { View } from './views.ts'

declare const __native: {
  sys: {
    key(key: string, code: string, down: 0 | 1, repeat: number, modifiers: number): void
    shot(path: string): void
  }
}

type Files = Record<ManualLights, { first: string; hybrid: string }>

function replay(hour: number, hold: number, files: Files): WalkHooks {
  const states: ManualLights[] = []
  return {
    hour,
    reference: true,
    before(t) {
      if (t > 0 && t % hold === 0) {
        __native.sys.key('KeyL', 'KeyL', 1, 0, 0)
        __native.sys.key('KeyL', 'KeyL', 0, 0, 0)
      }
    },
    after(t, _pose, time, renderer, cut, lights) {
      if (time !== hour) throw Error('Light switch moved the clock')
      if (t < hold) return
      const stats = Reflect.get(renderer, 'hybridStats')
      const first = t % hold === 0
      if (
        !stats?.active ||
        cut !== first ||
        !Number.isInteger(stats.historyFrames) ||
        (first ? stats.historyFrames !== 1 : stats.historyFrames <= 1)
      )
        throw Error('Unexpected history at frame ' + t)
      if (stats.blasBuilds || stats.tlasBuilt) throw Error('Light switch rebuilt geometry')
      if (lights === 'auto') throw Error('Expected a manual light setting')
      if (first) {
        if (states.includes(lights)) throw Error('Light switch did not toggle')
        states.push(lights)
        __native.sys.shot(files[lights].first)
      } else if (states.at(-1) !== lights) throw Error('Light setting changed during accumulation')
      if (t % hold === hold - 1) __native.sys.shot(files[lights].hybrid)
    },
  }
}

export function captureLights(
  name: string,
  view: View,
  hour: number,
  size: Resolution,
  hold: number,
  out: string,
) {
  assert(hold > 1)
  mkdirSync(out, { recursive: true })
  const paths = (mode: ManualLights) => {
    const base = join(out, captureName(name, hour, mode))
    return { first: base + '-first.png', hybrid: base + '-hybrid.png' }
  }
  const files = { on: paths('on'), off: paths('off') }
  const all = [...Object.values(files.on), ...Object.values(files.off)]
  for (const file of all) rmSync(file, { force: true })
  const log = capture(
    { name: 'lights/' + name, view, size, frames: hold * 3, sequence: true },
    replay,
    hour,
    hold,
    files,
  )
  for (const file of all) assert(existsSync(file), 'Missing ' + file)
  return log
}
