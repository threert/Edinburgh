import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { capture } from './offscreen.ts'
import type { WalkHooks } from '../viewer/main.ts'
import type { Pose } from '../viewer/navigation.ts'

// Only present when the replay is running in the ThreeRT host.
declare const __native: {
  sys: {
    key(key: string, code: string, down: 0 | 1, repeat: number, modifiers: number): void
    pointer(
      type: 'pointerdown' | 'pointermove' | 'pointerup',
      x: number,
      y: number,
      button: number,
      buttons: number,
      dx: number,
      dy: number,
      modifiers: number,
    ): void
  }
}

function replay(): WalkHooks {
  const key = (k: string, down: 0 | 1) => __native.sys.key(k, k, down, 0, 0)
  const tap = (k: string, modifiers = 0) => {
    __native.sys.key(k, k, 1, 0, modifiers)
    __native.sys.key(k, k, 0, 0, modifiers)
  }
  return {
    before(t) {
      if (t === 1 || t === 19) tap('Digit5')
      if (t === 5) tap('BracketRight')
      if (t === 8) tap('BracketLeft')
      if (t === 10 || t === 12 || t === 63) tap('KeyL')
      if (t === 14 || t === 65) tap('KeyL', 1)
      if (t === 2 || t === 20) {
        key('KeyS', 1)
        key('ShiftLeft', 1)
      }
      if (t === 17 || t === 35) {
        key('KeyS', 0)
        key('ShiftLeft', 0)
      }
      if (t === 18 || t === 36) tap('KeyC')
      if (t === 37 || t === 50) tap('KeyR')
      if (t === 38) {
        tap('KeyF')
        key('KeyE', 1)
      }
      if (t === 46) key('KeyE', 0)
      if (t === 47) tap('KeyF')
      if (t === 51) __native.sys.pointer('pointerdown', 50, 50, 2, 2, 0, 0, 0)
      if (t === 52) __native.sys.pointer('pointermove', 110, 70, 2, 2, 60, 20, 0)
      if (t === 53) __native.sys.pointer('pointerup', 110, 70, 2, 0, 0, 0, 0)
      if (t >= 54 && t < 61) tap('Digit' + (t - 53))
      if (t === 61) tap('Home')
      if (t === 62 || t === 69) tap('KeyN')
      if (t === 63 || t === 66) tap('KeyP')
      if (t === 67 || t === 68) tap('KeyT')
    },
    after(t, s, hour, renderer, cut, lights) {
      const expected = t === 10 || t === 11 ? 'on' : [12, 13, 63, 64].includes(t) ? 'off' : 'auto'
      if (lights !== expected) throw Error('Wrong city lights at frame ' + t)
      const stats = Reflect.get(renderer, 'hybridStats')
      const limit = Reflect.get(renderer, 'getHybridShadowLimit')?.call(renderer)
      if (stats?.active && limit >= 11 && (stats.lights !== 11 || renderer.shadowMap.enabled))
        throw Error('Street lights did not use the hardware shadow budget at frame ' + t)
      if (stats && [5, 8, 10, 12, 14, 62, 63, 65, 67, 68, 69].includes(t)) {
        if (!cut || stats.historyFrames !== 1) throw Error('Stale lighting history at frame ' + t)
        if (stats.tlasBuilt || stats.blasBuilds) throw Error('Rebuilt geometry on a lighting cut')
      }
      console.log('HOUR', JSON.stringify([t, hour]))
      console.log('POSE', JSON.stringify([t, s]))
    },
  }
}

function isPose(value: unknown): value is Pose {
  if (!value || typeof value !== 'object') return false
  return (
    ['x', 'y', 'eye', 'yaw', 'pitch'].every((key) => Number.isFinite(Reflect.get(value, key))) &&
    ['flying', 'collision', 'locked'].every((key) => typeof Reflect.get(value, key) === 'boolean')
  )
}

const frames = 72
const scaled = process.argv.includes('--scaled')
const name = scaled ? 'smoke-scaled' : 'smoke'
const renderScale = scaled ? 0.75 : 1
const log = capture({ name, size: '960x540', frames, renderScale }, replay)
const image = PNG.sync.read(readFileSync(join(import.meta.dirname, '../out', name + '.png')))
assert.equal(image.width, 960)
assert.equal(image.height, 540)
const points = new Map<number, Pose>()
for (const [, text] of log.matchAll(/POSE (\[.*\])/g)) {
  assert(text)
  const record: unknown = JSON.parse(text)
  assert(Array.isArray(record) && record.length === 2)
  const [tick, pose]: unknown[] = record
  assert.equal(tick, points.size, 'Skipped or duplicate frame')
  assert(isPose(pose), 'Invalid walker pose at frame ' + tick)
  points.set(tick, pose)
}
assert.equal(points.size, frames)
function at(tick: number): Pose {
  const pose = points.get(tick)
  assert(pose, 'No camera pose for frame ' + tick)
  return pose
}
const distance = (a: number, b: number) => Math.hypot(at(b).x - at(a).x, at(b).y - at(a).y)
assert(!at(1).collision && at(19).collision && !at(36).collision)
assert(Math.abs(distance(1, 17) - 3.1) < 1e-5 && distance(19, 35) < 1.2)
assert(at(45).flying && at(45).eye > at(37).eye + 1.5)
assert(!at(47).flying)
assert(at(52).yaw < at(51).yaw && at(52).pitch < at(51).pitch)
assert.equal(
  new Set(Array.from({ length: 7 }, (_, i) => at(54 + i).x + ',' + at(54 + i).y)).size,
  7,
)
assert.deepEqual(at(61), at(0))
const hours = [...log.matchAll(/HOUR (\[.*\])/g)].map(([, json]) => JSON.parse(json!)[1] as number)
assert.equal(hours.length, frames)
assert.deepEqual(hours.slice(4, 9), [12, 13, 13, 13, 12])
assert.equal(hours[61], 12)
assert.equal(hours[62], 0)
assert(Math.abs(hours[65]! - 3 / 150) < 1e-8)
assert.equal(hours[66], hours[65])
assert.deepEqual(hours.slice(67), [6.5, 12, 0, 0, 0])
assert.equal(distance(61, 71), 0)
console.log('Verified navigation, all seven views, day/night, city lights, presets, playback and pause.')
