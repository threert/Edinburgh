import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { capture } from './offscreen.ts'
import type { WalkHooks } from '../viewer/main.ts'
import { clearingSeconds, scenes, type ScenePreset } from '../viewer/weather.ts'

declare const __native: {
  sys: {
    key(key: string, code: string, down: 0 | 1, repeat: number, modifiers: number): void
    shot(path: string): void
  }
}

function walkthrough(path: string, presets: readonly ScenePreset[], interval: number, seconds: number): WalkHooks {
  const start = presets.length * interval
  function tap(code: string, shift = false) {
    __native.sys.key(code, code, 1, 0, Number(shift))
    __native.sys.key(code, code, 0, 0, Number(shift))
  }
  return {
    hour: 0,
    weather: 'gold',
    before(frame) {
      if (frame === start + 50) tap('KeyX', true)
      else if (frame === start + 51) __native.sys.key('KeyW', 'KeyW', 1, 0, 0)
      else if (frame === start + 78) {
        __native.sys.key('KeyW', 'KeyW', 0, 0, 0)
        tap('Digit9')
      } else if (frame === start + 90) tap('KeyX')
      else if (frame === start + 12) tap('KeyK', true)
      else if (frame === start + 22) tap('Digit4')
      else if (frame === start + 32) tap('KeyK')
      else if (frame === start + 47) tap('KeyB')
      else if (frame === start) tap('KeyB', true)
      else if (frame === start + 6) tap('KeyB')
      else if (frame < start && frame % interval === 0) tap('KeyG')
    },
    after(frame, pose, hour, _renderer, cut, lights, weather, clearing, flash, cover) {
      if (frame >= start + 50) {
        const step = frame - start - 50
        if (hour !== 0 || weather !== 'snow' || lights !== 'auto' || flash !== 0 ||
            (step < 40 ? cover !== 0.92 : cover >= 0.92) || (step >= 28 && pose.x !== -38.19))
          throw Error('Unexpected snow state at frame ' + frame)
        if (step === 39) __native.sys.shot(path + '/tracks.png')
        return
      }
      if (frame >= start + 12) {
        const step = frame - start - 12
        if (pose.x !== (step < 10 ? -38.19 : 30) || hour !== 19.25 || weather !== 'rain' ||
            (step < 20 ? flash !== 1 : step >= 35 ? flash !== 0 : flash <= 0))
          throw Error('Unexpected lightning state at frame ' + frame)
        if (step === 9) __native.sys.shot(path + '/lightning.png')
        return
      }
      if (frame >= start) {
        // Only the jump to the morning camera should reset temporal history.
        const step = frame - start
        const expected = Math.min(step + 1, 11 - step) / (30 * seconds)
        if (pose.x !== -38.19 || hour !== 6 + 32 / 60 || lights !== 'auto' || weather !== 'rain' ||
            cut !== (step === 0) || Math.abs(clearing - expected) > 1e-6)
          throw Error('Unexpected shower transition at frame ' + frame)
        return
      }
      const scene = presets[Math.floor(frame / interval)]
      if (!scene || hour !== scene.hour || weather !== scene.weather || lights !== 'auto' ||
          cut !== (frame % interval === 0) || pose.x !== -46.58)
        throw Error('Unexpected weather switch at frame ' + frame)
      if (frame % interval === interval - 1) __native.sys.shot(path + '/' + scene.id + '.png')
    },
  }
}

const out = join(import.meta.dirname, '..', 'out')
mkdirSync(out, { recursive: true })
const directory = mkdtempSync(join(out, 'weather-'))
const interval = 18
const frames = scenes.length * interval + 94
capture({
  name: 'weather', directory, size: '1280x720', frames, renderScale: 1, sequence: true,
}, walkthrough, directory, scenes, interval, clearingSeconds)
for (const scene of scenes) {
  const file = join(directory, scene.id + '.png')
  const png = PNG.sync.read(readFileSync(file))
  assert.equal(png.width, 1280)
  assert.equal(png.height, 720)
  assert(png.data.some((value, i) => i % 4 !== 3 && value > 100))
  console.log(scene.label, file)
}
for (const name of ['lightning', 'tracks']) {
  const file = join(directory, name + '.png')
  const image = PNG.sync.read(readFileSync(file))
  assert.equal(image.width, 1280)
  assert.equal(image.height, 720)
  console.log(name, file)
}
