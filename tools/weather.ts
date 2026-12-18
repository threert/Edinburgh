import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { capture } from './offscreen.ts'
import type { WalkHooks } from '../viewer/main.ts'
import { scenes, type ScenePreset } from '../viewer/weather.ts'

declare const __native: {
  sys: {
    key(key: string, code: string, down: 0 | 1, repeat: number, modifiers: number): void
    shot(path: string): void
  }
}

function walkthrough(path: string, presets: readonly ScenePreset[], interval: number): WalkHooks {
  return {
    hour: 0,
    weather: 'gold',
    before(frame) {
      if (frame % interval !== 0) return
      __native.sys.key('KeyG', 'KeyG', 1, 0, 0)
      __native.sys.key('KeyG', 'KeyG', 0, 0, 0)
    },
    after(frame, pose, hour, _renderer, cut, lights, weather) {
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
const frames = scenes.length * interval
capture({
  name: 'weather', directory, size: '1280x720', frames, renderScale: 1, sequence: true,
}, walkthrough, directory, scenes, interval)
for (const scene of scenes) {
  const file = join(directory, scene.id + '.png')
  const png = PNG.sync.read(readFileSync(file))
  assert.equal(png.width, 1280)
  assert.equal(png.height, 720)
  assert(png.data.some((value, i) => i % 4 !== 3 && value > 100))
  console.log(scene.label, file)
}
