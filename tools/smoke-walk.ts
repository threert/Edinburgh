import assert from 'node:assert/strict'
import type { Moment } from '../walk/relight.ts'
import type { Movement } from '../walk/locomotion.ts'
import { capture } from './offscreen.ts'
import { keyboard } from './playback.ts'
import type { Keyframe } from './rehearsal.ts'

const keys: Keyframe[] = [
  [0, 'KeyW', 1.2], [0, 'Digit3'],
  [1.7, 'Space'], [1.8, 'Digit6'],
  [2.5, 'KeyB'], [3.5, 'KeyB'],
  [4.5, 'Tab'], [4.6, 'Digit0'], [5.5, 'Digit0'],
]
const fps = 12, lead = 6, seconds = 7
const log = capture(
  { name: 'walk-smoke', size: '960x540', directory: 'dist-walk', frames: fps * seconds + lead },
  keyboard, keys, fps, lead,
)
const weather = Array.from(log.matchAll(/weather (\{[^\r\n]+\})/g), (m) => JSON.parse(m[1]!) as Moment)
const poses = Array.from(log.matchAll(/pose (\{[^\r\n]+\})/g), (m) =>
  JSON.parse(m[1]!) as { body: Movement; tour: number })
assert.equal(weather.length, seconds)
assert.equal(poses.length, seconds)
assert.ok(poses.every((p) => p.tour === -1))
assert.ok(Math.hypot(poses[1]!.body.x - poses[0]!.body.x, poses[1]!.body.y - poses[0]!.body.y) > 0.8)
assert.ok(weather[1]!.rain > 0.6 && weather[1]!.headlights)
assert.ok(weather[2]!.hour > 20 && weather[2]!.rain === 0)
assert.deepEqual(weather.slice(2, 5).map((s) => s.street), [1, 0, 1])
assert.ok(weather.slice(2).every((s) => s.traffic === weather[2]!.traffic))
assert.deepEqual(weather.slice(5).map((s) => s.lamp), [false, true])
console.log('Walking, rain, night, frozen traffic, street and arch lights OK')
