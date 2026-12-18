import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { createClock } from '../viewer/clock.ts'
import { createLighting } from '../viewer/lighting.ts'
import { clearingSeconds, forecasts, startView, scenes } from '../viewer/weather.ts'

test('a lighting scene recalls the hour and automatic lights, weather alone keeps playback', () => {
  const clock = createClock()
  clock.setCityLights('off')
  clock.toggle()
  for (const { weather } of forecasts) {
    assert(clock.key('KeyV'))
    assert.equal(clock.weather, weather)
    assert.equal(clock.hour, 12)
    assert.equal(clock.cityLights, 'off')
    assert(clock.playing)
  }
  // Begin at the last scene. Its midnight and the sunset share clear weather.
  clock.setWeather('gold')
  clock.seek(0)
  clock.toggle()
  for (const { weather, hour } of scenes) {
    assert(clock.key('KeyG'))
    assert.equal(clock.weather, weather)
    assert.equal(clock.hour, hour)
    assert.equal(clock.cityLights, 'auto')
    assert(!clock.playing)
  }
  assert(clock.key('KeyG'))
  assert.equal(clock.hour, 17.25)
  clock.setWeather('rain')
  clock.key('KeyN')
  assert.equal(clock.weather, 'rain')
  assert.equal(clock.hour, 0)
})

test('precipitation changes the key light and stone, restoring the original finish on clear-up', () => {
  const scene = new T.Scene()
  const city = new T.Group()
  const material = new T.MeshStandardMaterial({ roughness: 0.4, metalness: 0.02 })
  const paving = {
    material, base: material.color.clone(), roughness: material.roughness,
    metalness: material.metalness, normal: material.normalScale.x, puddle: false,
  }
  const light = createLighting(scene, city, new T.Texture(), new T.Texture(), [], [], [paving])
  const key = scene.children.find((node) => node instanceof T.DirectionalLight)
  assert(key)
  const original = key.intensity
  const background = scene.backgroundNode
  for (let cycle = 0; cycle < 3; cycle++) {
    light.setHour(12, 'auto', 'rain')
    assert(key.intensity < original)
    assert(material.roughness < paving.roughness)
    assert(material.normalScale.x < paving.normal)
    light.setHour(12, 'on', 'snow')
    assert(material.roughness > paving.roughness)
    assert(city.children.some((obj) => obj instanceof T.PointLight && obj.intensity > 0))
    light.setHour(12)
    assert.equal(light.weather, 'cloud')
    assert.equal(key.intensity, original)
    assert.equal(material.roughness, paving.roughness)
    assert.equal(material.metalness, paving.metalness)
    assert.equal(material.normalScale.x, paving.normal)
    assert(material.color.equals(paving.base))
    assert.equal(scene.backgroundNode, background)
  }
})

test('the low sun and lantern positions stay fixed when only the weather changes', () => {
  const scene = new T.Scene()
  const city = new T.Group()
  const lights = createLighting(scene, city, new T.Texture(), new T.Texture(), [])
  for (const hour of [6.5, 12, 17.25, 0]) {
    lights.setHour(hour)
    const direction = lights.air.sunDirection.clone()
    const lamps = lights.air.locations.map(location => location.clone())
    for (const { weather } of scenes) {
      lights.setHour(hour, 'off', weather)
      assert(lights.air.sunDirection.equals(direction))
      assert.deepEqual(lights.air.locations, lamps)
      assert.equal(lights.air.lampRadiance, 0)
    }
  }
  lights.setHour(17.25, 'auto', 'gold')
  assert(lights.air.sunRadiance.r > 0)
  lights.setHour(18.5, 'auto', 'rain')
  assert(lights.air.lampRadiance > 0)
  assert.equal(lights.air.sunRadiance.r, 0)
  const clock = createClock(6.5, 'mist')
  clock.key('KeyL')
  assert.equal(clock.cityLights, 'off')
})

test('links recall a viewpoint, forecast and display language', () => {
  const entry = startView('?scene=rain&view=7&lang=zh')
  assert.equal(entry.viewpoint, 6)
  assert.equal(entry.low, false)
  assert.equal(startView('?scene=rain&view=9&low=1').low, true)
  assert.equal(startView('?low=0').low, false)
  assert.equal(entry.scene.weather, 'rain')
  assert.equal(entry.language, 'zh')
  assert.equal(startView('?scene=rain&view=8').viewpoint, 7)
  assert.equal(startView('?scene=snow&view=9').viewpoint, 8)
  assert.deepEqual(startView('?scene=invalid&view=12'), startView())
})

test('the shower can reverse, scrub and stop independently of the day and lamps', () => {
  const clock = createClock(6.5, 'rain')
  clock.setCityLights('off')
  clock.key('KeyB')
  clock.advance(clearingSeconds / 4)
  assert.equal(clock.clearing, 0.25)
  clock.key('KeyB')
  clock.advance(clearingSeconds / 4)
  assert.equal(clock.clearing, 0)
  assert.equal(clock.clearingDirection, 0)
  clock.key('KeyB')
  for (let i = 0; i < clearingSeconds * 30; i++) clock.advance(1 / 30)
  assert.equal(clock.clearing, 1)
  assert.equal(clock.clearingDirection, 0)
  assert.equal(clock.hour, 6.5)
  assert.equal(clock.cityLights, 'off')
  clock.toggle()
  clock.key('KeyB')
  clock.setClearing(0.46)
  clock.advance(5)
  assert.equal(clock.hour, 7.5)
  assert.equal(clock.clearing, 0.46)
  clock.setWeather('gold')
  clock.key('KeyB')
  assert.equal(clock.weather, 'rain')
  clock.advance(clearingSeconds / 4)
  assert.equal(clock.clearing, 0.75)
  clock.recall(scenes[1])
  assert.equal(clock.clearing, 0)
  assert.equal(clock.clearingDirection, 0)
})

test('sunlight returns before the mist disperses, with wet paving and fixed shadow geometry', () => {
  const scene = new T.Scene()
  const m = new T.MeshStandardMaterial({ roughness: 0.4 })
  const lights = createLighting(scene, new T.Group(), new T.Texture(), new T.Texture(), [], [], [{
    material: m, base: m.color.clone(), roughness: 0.4, metalness: 0, normal: 1, puddle: false,
  }])
  const key = scene.children.find((node) => node instanceof T.DirectionalLight)
  assert(key && scene.fog instanceof T.FogExp2)
  const hour = 6 + 32 / 60
  lights.setHour(hour, 'auto', 'gold')
  const full = key.intensity
  const clearFog = scene.fog.density
  const direction = key.position.clone()
  const fill = scene.environmentIntensity
  const auto = lights.air.lampRadiance
  key.shadow.needsUpdate = false
  lights.setHour(hour, 'auto', 'rain')
  assert.equal(key.intensity, 0)
  const wet = m.roughness
  const mist = scene.fog.density
  assert(lights.air.lampRadiance > auto)
  lights.setHour(hour, 'auto', 'rain', 0.77)
  assert.equal(key.intensity, full)
  assert(scene.fog.density > clearFog && scene.fog.density < mist)
  lights.setHour(hour, 'auto', 'rain', 1)
  assert.equal(scene.environmentIntensity, fill)
  assert.equal(scene.fog.density, clearFog)
  assert.equal(lights.air.lampRadiance, auto)
  assert.equal(m.roughness, wet)
  assert(key.position.equals(direction))
  assert.equal(key.shadow.needsUpdate, false)
  lights.setHour(hour, 'auto', 'snow', 1)
  assert.equal(lights.air.clearing, 0)
})

test('rain links accept a fixed opening or playback and ignore unrelated inputs', () => {
  assert.equal(startView('?scene=rain&clearing=play').clearing, 'play')
  assert.equal(startView('?scene=rain&clearing=42').clearing, 0.42)
  assert.equal(startView('?scene=rain&clearing=108').clearing, 1)
  assert.equal(startView('?scene=rain&clearing=bad').clearing, 0)
  assert.equal(startView('?scene=snow&clearing=play').clearing, 0)
})

test('a local time link keeps the forecast and its original scene button', () => {
  const midnight = startView('?scene=gold&time=00:00&view=4')
  assert.equal(startView('?scene=moon').scene.weather, 'gold')
  assert.equal(startView('?scene=moon').hour, 0)
  assert.equal(midnight.hour, 0)
  assert.equal(midnight.scene.hour, 17.25)
  assert.equal(midnight.scene.weather, 'gold')
  assert.equal(midnight.viewpoint, 3)
  assert.equal(startView('?time=23%3A59').hour, 23 + 59 / 60)
  for (const bad of ['24:00', '12:60', '00:00am', '1', '12:', '']) {
    assert.equal(startView('?scene=rain&time=' + bad).hour, 18.5)
  }
})
