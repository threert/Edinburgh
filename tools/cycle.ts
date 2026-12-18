// Keep the camera fixed so a reset or a rebuild can only come from lighting.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import type { WalkHooks } from '../viewer/main.ts'
import { capture, type Resolution } from './offscreen.ts'
import { views, type View } from './views.ts'

declare const __native: {
  sys: {
    key(key: string, code: string, down: 0 | 1, repeat: number, modifiers: number): void
    shot(path: string): void
  }
}

const start = 5
const warmup = 20
export const steps = 120 * 30
export const cycleFrames = warmup + steps + 2

// An observation at 05:00 belongs at the end, after the full circuit.
export function dayTick(hour: number) {
  if (!(hour >= 0 && hour < 24)) throw new RangeError('Expected an hour in [0, 24)')
  const elapsed = (hour - start + 24) % 24
  return Math.round(((elapsed || 24) * steps) / 24)
}

// Each seven-frame window runs without stopping the clock. Preserve the
// order across midnight, when the hour wraps but the tick still increases.
export function dayObservations(adjacent = false) {
  if (!adjacent) return [5.5, 6, 6.5, 8, 12, 16, 17.5, 18, 18.5, 20, 0, 5]
  return [6, 6.5, 17.5, 18, 0].flatMap((hour) =>
    Array.from({ length: 7 }, (_, i) => {
      const tick = dayTick(hour) + i - 3
      return Math.round(((start + (24 * tick) / steps) % 24) * 1e6) / 1e6
    }),
  )
}

type Shots = Record<number, string>

function replay(
  start: number,
  warmup: number,
  steps: number,
  shots: Shots,
  reference: boolean,
): WalkHooks {
  let next = 0
  return {
    hour: start,
    reference,
    before(t) {
      if (t === warmup + 1 || t === warmup + steps + 1) {
        __native.sys.key('KeyP', 'KeyP', 1, 0, 0)
        __native.sys.key('KeyP', 'KeyP', 0, 0, 0)
      }
    },
    after(t, _pose, hour, renderer, cut) {
      const i = t - warmup
      const expected = (start + (24 * Math.max(0, Math.min(i, steps))) / steps) % 24
      const gap = Math.abs(hour - expected)
      if (next++ !== t || !Number.isFinite(hour) || Math.min(gap, 24 - gap) > 1e-6)
        throw Error('Clock drift at frame ' + t)
      // Read the desktop entry's counters without a GPU readback.
      const stats = Reflect.get(renderer, 'hybridStats')
      if (
        !stats?.active ||
        !stats.tracedSky ||
        stats.reflectionMode !== 'hardware' ||
        stats.instances !== 133 ||
        stats.triangles !== 3950000
      )
        throw Error('Expected the complete hardware ray-traced city at frame ' + t)
      if (t && (cut || !(stats.historyFrames > 1)))
        throw Error('Unexpected history reset at frame ' + t + ', hour ' + hour)
      if (t && (stats.blasBuilds || stats.tlasBuilt || stats.tlasRefit || stats.normalUploadBytes))
        throw Error('Static geometry changed at frame ' + t)
      const file = shots[i]
      if (file) __native.sys.shot(file)
      if (i === steps + 1) console.log('CYCLE complete', next)
    },
  }
}

export function captureDay(
  view: View,
  size: Resolution,
  shots: Shots,
  reportDirectory?: string,
) {
  const files = Object.values(shots)
  const log = capture(
    {
      ...(reportDirectory ? { name: 'day', directory: reportDirectory } : { name: 'cycle' }),
      view,
      size,
      frames: cycleFrames,
      timeout: 2400,
      sequence: files.length > 0,
    },
    replay,
    start,
    warmup,
    steps,
    shots,
    !!reportDirectory,
  )
  assert(log.includes('CYCLE complete ' + cycleFrames), 'Full day did not finish')
  for (const file of files) assert(existsSync(file), 'Missing frame ' + file)
  console.log('05:00 to 05:00 with continuous history and no geometry rebuilds after startup.')
  return log
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (args.length && (args.length !== 1 || args[0] !== '--capture'))
    throw Error('Usage: npm run test:cycle [-- --capture]')
  const view = views['royal-mile']
  assert(view)
  const shots: Shots = {}
  if (args.length) {
    const out = join(import.meta.dirname, '../out')
    mkdirSync(out, { recursive: true })
    const folder = mkdtempSync(join(out, 'day-'))
    for (let i = 0; i < steps; i += 5)
      shots[i] = join(folder, 'frame-' + String(i / 5).padStart(4, '0') + '.png')
    console.log('Saving frames to', folder)
  }
  captureDay(view, args.length ? '1280x720' : '256x144', shots)
}
