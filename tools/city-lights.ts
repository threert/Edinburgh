// Switch the clock or city lights twice without recreating the renderer.
// Each new state has a single path reference for frames one and thirteen.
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

type State = { hour: number; lights?: ManualLights }
type Shot = State & { first: string; hybrid: string }

function replay(hour: number, key: string, hold: number, shots: Shot[]): WalkHooks {
  const seen: Shot[] = []
  return {
    hour,
    reference: true,
    before(t) {
      if (t > 0 && t % hold === 0) {
        __native.sys.key(key, key, 1, 0, 0)
        __native.sys.key(key, key, 0, 0, 0)
      }
    },
    after(t, _pose, time, renderer, cut, lights) {
      if (t < hold) {
        if (time !== hour || lights !== 'auto') throw Error('Unexpected initial lighting')
        return
      }
      const stats = Reflect.get(renderer, 'hybridStats')
      const first = t % hold === 0
      if (
        !stats?.active ||
        cut !== first ||
        !Number.isInteger(stats.historyFrames) ||
        (first ? stats.historyFrames !== 1 : stats.historyFrames <= 1)
      )
        throw Error('Unexpected history at frame ' + t)
      if (stats.blasBuilds || stats.tlasBuilt || stats.tlasRefit)
        throw Error('Light switch rebuilt geometry')
      const shot = shots.find((s) => s.hour === time && (s.lights ?? 'auto') === lights)
      if (!shot) throw Error('Unexpected light or clock setting at frame ' + t)
      if (first) {
        if (seen.includes(shot)) throw Error('Light switch did not toggle')
        seen.push(shot)
        __native.sys.shot(shot.first)
      } else if (seen.at(-1) !== shot) throw Error('Lighting changed during accumulation')
      if (t % hold === hold - 1) __native.sys.shot(shot.hybrid)
    },
  }
}

export function captureSwitches(
  name: string,
  view: View,
  mode: number | 'day-night',
  size: Resolution,
  hold: number,
  out: string,
) {
  assert(hold > 1)
  mkdirSync(out, { recursive: true })
  const states: State[] = mode === 'day-night'
    ? [{ hour: 0 }, { hour: 12 }]
    : [{ hour: mode, lights: 'off' }, { hour: mode, lights: 'on' }]
  const shots = states.map((state) => {
    const base = join(out, captureName(name, state.hour, state.lights))
    return { ...state, first: base + '-first.png', hybrid: base + '-hybrid.png' }
  })
  const files = shots.flatMap(({ first, hybrid }) => [first, hybrid])
  for (const file of files) rmSync(file, { force: true })
  const log = capture(
    { name, directory: out, view, size, frames: hold * 3, sequence: true },
    replay,
    mode === 'day-night' ? 12 : mode,
    mode === 'day-night' ? 'KeyN' : 'KeyL',
    hold,
    shots,
  )
  for (const file of files) assert(existsSync(file), 'Missing ' + file)
  return { log, states }
}
