import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { createClock } from '../viewer/clock.ts'
import { eveningSeconds, lastLight, moonrise } from '../viewer/evening.ts'
import { trackCuts } from '../viewer/history.ts'
import { createLighting } from '../viewer/lighting.ts'
import { startView } from '../viewer/weather.ts'
import { setWindowLight, windowMap } from '../viewer/windows.ts'

test('the evening can pause, reverse and preserve the forecast, lamps and chosen time', () => {
  const clock = createClock(12, 'snow')
  clock.setCover(0.61)
  clock.setCityLights('on')
  assert(clock.key('KeyN', true))
  assert.equal(clock.hour, lastLight)
  assert.equal(clock.eveningDirection, 1)
  for (let i = 0; i < 260; i++) clock.advance(1 / 30)
  const here = clock.hour
  clock.toggle()
  assert.equal(clock.advance(2), here)
  clock.key('KeyN', true)
  assert.equal(clock.hour, here)
  assert.equal(clock.eveningDirection, -1)
  for (let i = 0; i < 260; i++) clock.advance(1 / 30)
  assert.equal(clock.hour, lastLight)
  assert.equal(clock.eveningDirection, 0)
  assert(!clock.playing)
  assert.equal(clock.cityLights, 'on')
  assert.equal(clock.cover, 0.61)

  clock.seek(18.6)
  clock.sunset()
  assert.equal(clock.hour, 18.6)
  assert(clock.advance(1 / 60) > 18.6)
  clock.seek(19.6)
  assert.equal(clock.eveningDirection, 0)
  assert.equal(clock.advance(2), 19.6)
  clock.sunset()
  assert(clock.advance(1 / 60) < 19.6)
  clock.key('KeyN')
  assert.equal(clock.hour, 12)
  assert(!clock.playing)
})

test('evening reaches the moon and back without skipping across a temporal cut', () => {
  for (const fps of [4, 30]) {
    const camera = new T.PerspectiveCamera()
    const cut = trackCuts()
    const clock = createClock(lastLight, 'gold')
    assert(cut(camera, clock.hour))
    for (const destination of [moonrise, lastLight]) {
      clock.sunset()
      let frames = 0
      while (clock.playing) {
        const before = clock.hour
        clock.advance(1 / fps)
        assert(++frames <= 3 * eveningSeconds * fps)
        assert(destination === moonrise ? clock.hour > before : clock.hour < before)
        assert(!cut(camera, clock.hour))
      }
      assert.equal(clock.hour, destination)
      if (fps === 30) assert.equal(frames, fps * eveningSeconds)
    }
  }
})

test('dusk links select a direction and honour a supplied time', () => {
  const dusk = startView('?scene=rain&dusk=play')
  assert.equal(dusk.hour, lastLight)
  assert.equal(dusk.sunset, 1)
  const reverse = startView('?scene=gold&dusk=reverse')
  assert.equal(reverse.hour, moonrise)
  assert.equal(reverse.sunset, -1)
  assert.equal(startView('?dusk=play&time=18:30').hour, 18.5)
  assert.equal(startView('?dusk=unknown').sunset, undefined)
})

test('cool sky fill follows the opening, leaves the HDR untouched and returns to white', () => {
  const sky = new T.Texture()
  const city = new T.Group()
  const lights = createLighting(new T.Scene(), city, new T.Texture(), sky, [])
  const tint = lights.skyTint
  lights.setHour(19.5, 'auto', 'gold')
  assert(tint.b > tint.g && tint.g > tint.r)
  const full = tint.clone()
  lights.setHour(19.5, 'off', 'rain', 1)
  assert(full.equals(tint))
  lights.setHour(19.5, 'off', 'rain', 0.5)
  assert(tint.r > full.r && tint.r < 1)
  for (const forecast of ['cloud', 'rain', 'snow', 'mist'] as const) {
    lights.setHour(19.5, 'auto', forecast)
    assert(tint.equals(new T.Color(0xffffff)))
  }
  lights.setHour(12, 'auto', 'gold')
  assert(tint.equals(new T.Color(0xffffff)))
  assert.equal(sky.version, 0)
})

test('different rooms turn on in stages using the same texture and reversible transform', () => {
  const map = windowMap()
  const version = map.version
  const { width, height, data } = map.image
  assert(data)
  const litRooms = (level: number) => {
    setWindowLight(map, level)
    const row = Math.floor((0.5 + map.offset.y) * height)
    let lit = 0
    for (let i = 0; i < width; i++) if (data[(row * width + i) * 4]) lit++
    return lit
  }
  const half = litRooms(0.5)
  assert.equal(litRooms(0), 0)
  assert(half > 0 && half < litRooms(1))
  assert.equal(litRooms(0.5), half)
  assert.equal(map.version, version)
})
