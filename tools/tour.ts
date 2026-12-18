// Exercise camera motion and a changing sky together. The path tracer
// receives the exact camera used on each observation frame.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { WalkHooks } from '../viewer/main.ts'
import { capture, type Resolution } from './offscreen.ts'
import type { View } from './views.ts'

declare const __native: {
  sys: {
    key(key: string, code: string, down: 0 | 1, repeat: number, modifiers: number): void
    shot(path: string): void
  }
}

type Pose = [x: number, y: number, z: number, yaw: number, pitch: number]
type Shot = {
  name: string
  hour: number
  fov: number
  start: Pose
  end: Pose
}

const shots: Shot[] = [
  {
    name: 'entrance',
    hour: 5.5,
    fov: 44,
    start: [56, 334, 89.27, 3.19, 0.29],
    end: [51.5, 333, 89.4, 3.08, 0.4],
  },
  {
    name: 'crown',
    hour: 12,
    fov: 39,
    start: [-22, 312, 89.5, 0.74, 0.52],
    end: [-14, 311, 94, 0.91, 0.675],
  },
  {
    name: 'royal-mile',
    hour: 17.5,
    fov: 53,
    start: [-49, 317, 87.36, 0.19, 0.21],
    end: [-41, 318, 87.7, 0.41, 0.315],
  },
  {
    name: 'arcade',
    hour: 0,
    fov: 50,
    start: [-44, 309.6, 87.4, -0.62, 0.23],
    end: [-40.7, 309.6, 87.52, -1.04, 0.23],
  },
  {
    name: 'rain',
    hour: 1.2,
    fov: 34,
    start: [-34, 314, 86.65, -0.18, 0.105],
    end: [-26, 313.8, 86.95, -0.062, 0.09],
  },
]
const warmup = 16
const duration = 6 * 30
// Keep an extra frame after each take so the last screenshot is presented.
const stride = warmup + duration + 1
export const tourFrames = shots.length * stride

export function tourFrame(t: number, size: Resolution, adjacent = false) {
  const shot = Math.floor(t / stride)
  const take = shots[shot]
  if (!take || !Number.isInteger(t)) throw new RangeError('Invalid tour frame')
  const i = (t % stride) - warmup
  const step = Math.max(0, i)
  const u = step / duration
  const at = (j: 0 | 1 | 2 | 3 | 4) => take.start[j] + u * (take.end[j] - take.start[j])
  const view: View = [at(0), at(1), at(2), at(3), at(4), take.fov, size]
  return {
    name: take.name,
    hour: Math.round((take.hour + step / 150) * 1e6) / 1e6,
    view,
    index: i >= 0 && i < duration ? shot * duration + i : -1,
    observe: adjacent ? Math.abs(i - 90) <= 3 : i === 30 || i === 90 || i === 150,
  }
}

function replay(
  hours: number[],
  stride: number,
  warmup: number,
  files: Record<number, string>,
  reference: boolean,
): WalkHooks {
  const tap = (k: string) => {
    __native.sys.key(k, k, 1, 0, 0)
    __native.sys.key(k, k, 0, 0, 0)
  }
  return {
    hour: hours[0]!,
    reference,
    before(t) {
      // T seeks and pauses. The last take continues from the previous
      // night view, pausing only for its camera warm-up.
      if (t && t % stride === 0) tap(hours[t] === hours[t - 1] ? 'KeyP' : 'KeyT')
      if (t % stride === warmup + 1) tap('KeyP')
    },
    after(t, _pose, hour, renderer, cut) {
      const stats = Reflect.get(renderer, 'hybridStats')
      if (Math.abs(hour - hours[t]!) > 1e-6 || !Number.isFinite(hour))
        throw Error('Tour clock drift at ' + t)
      if (
        !stats?.active ||
        !stats.tracedSky ||
        stats.reflectionMode !== 'hardware' ||
        stats.triangles !== 3950000 ||
        stats.instances !== 133
      )
        throw Error('Incomplete hardware RT scene at ' + t)
      if (
        cut !== (t % stride === 0) ||
        (cut ? stats.historyFrames !== 1 : !(stats.historyFrames > 1))
      )
        throw Error('Unexpected history at ' + t + ', age ' + stats.historyFrames)
      if (t && (stats.tlasBuilt || stats.tlasRefit || stats.blasBuilds || stats.normalUploadBytes))
        throw Error('Unexpected geometry change at ' + t)
      const file = files[t]
      if (file) __native.sys.shot(file)
      if (t === hours.length - 1) console.log('TOUR complete', hours.length)
    },
  }
}

export function captureTour(size: Resolution, out: string, reference: boolean, adjacent = false) {
  mkdirSync(out, { recursive: true })
  const files: Record<number, string> = {}
  const frames = Array.from({ length: tourFrames }, (_, t) => tourFrame(t, size, adjacent))
  for (const [t, frame] of frames.entries()) {
    if (reference && frame.observe) {
      files[t] = join(out, frame.name + '-' + frame.hour + 'h-hybrid.png')
      rmSync(files[t], { force: true })
    } else if (!reference && frame.index >= 0) {
      files[t] = join(out, 'frame-' + String(frame.index).padStart(4, '0') + '.png')
    }
  }
  const log = capture(
    {
      ...(reference ? { name: 'motion', directory: out } : { name: 'tour' }),
      size,
      frames: tourFrames,
      timeout: 1200,
      sequence: true,
      view: { frames: frames.map((f) => f.view) },
    },
    replay,
    frames.map((f) => f.hour),
    stride,
    warmup,
    files,
    reference,
  )
  assert(log.includes('TOUR complete ' + tourFrames), 'Incomplete tour')
  for (const file of Object.values(files)) assert(existsSync(file), 'Missing ' + file)
  return { log, observations: frames.filter((f) => f.observe) }
}

if (import.meta.main) {
  if (process.argv.length !== 2) throw Error('Usage: npm run test:tour')
  const out = join(import.meta.dirname, '../out')
  mkdirSync(out, { recursive: true })
  const folder = mkdtempSync(join(out, 'tour-'))
  console.log('Saving frames to', folder)
  captureTour('1280x720', folder, false)
  console.log('Saved the five 6-second camera moves at 30 frames per second.')
}
