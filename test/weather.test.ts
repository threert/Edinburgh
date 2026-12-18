import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { createClock } from '../viewer/clock.ts'
import { createLighting } from '../viewer/lighting.ts'
import { footsteps } from '../viewer/tracks.ts'
import { clearingSeconds, firstSnow, forecasts, snowSeconds, startView, scenes } from '../viewer/weather.ts'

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
    metalness: material.metalness, normal: material.normalScale.x,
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
    material: m, base: m.color.clone(), roughness: 0.4, metalness: 0, normal: 1,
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

test('lightning needs a gesture, holds at its peak and returns to the same rain', () => {
  const clock = createClock(19.25, 'rain')
  clock.setCityLights('off')
  for (let i = 0; i < 120; i++) clock.advance(1)
  assert.equal(clock.flash, 0)
  assert.ok(clock.key('KeyK'))
  clock.advance(1)
  assert(clock.flash > 0 && clock.flash < 1)
  for (let i = 0; i < 120; i++) clock.advance(1 / 30)
  assert.equal(clock.flash, 1)
  const first = clock.strikeId
  clock.release()
  let last = 1
  for (let i = 0; i < 120; i++) {
    clock.advance(1 / 30)
    if (i === 28) clock.lightning()
    assert(clock.flash >= 0 && clock.flash <= last)
    last = clock.flash
  }
  assert.equal(clock.flash, 0)
  assert.equal(clock.hour, 19.25)
  assert.equal(clock.cityLights, 'off')
  assert.equal(clock.weather, 'rain')
  assert.equal(first, clock.strikeId)
  clock.toggleClearing()
  clock.advance(2)
  clock.lightning('still')
  assert.notEqual(first, clock.strikeId)
  assert.equal(clock.clearing, 0)
  assert.equal(clock.clearingDirection, 0)
  assert.equal(clock.frozen, true)
  assert.equal(clock.flash, 1)
  clock.key('KeyK')
  assert.equal(clock.frozen, false)
  clock.setClearing(0.1)
  assert.equal(clock.flash, 0)
  clock.lightning('still')
  clock.key('KeyV')
  assert.equal(clock.flash, 0)
})

test('lightning strength leaves shadow projection fixed and restores sky, key and wet haze', () => {
  const scene = new T.Scene()
  const lights = createLighting(scene, new T.Group(), new T.Texture(), new T.Texture(), [])
  const key = scene.children.find(child => child instanceof T.DirectionalLight) as T.DirectionalLight
  const hour = 19.25
  lights.setHour(hour, 'auto', 'rain')
  const wet = () => [
    key.intensity, ...key.position.toArray(), ...key.color.toArray(), scene.environmentIntensity,
    scene.backgroundIntensity, ...scene.fog!.color.toArray(), lights.air.lampRadiance, lights.exposure,
  ]
  const unlit = wet()
  const shadow = key.shadow
  shadow.needsUpdate = false
  lights.setHour(hour, 'auto', 'rain', 0, 1)
  assert(shadow.needsUpdate)
  assert(key.position.x > 0 && key.intensity > unlit[0]!)
  const source = key.position.clone()
  const sky = scene.environmentIntensity
  shadow.needsUpdate = false
  lights.setHour(hour, 'auto', 'rain', 0, 0.4)
  assert(source.equals(key.position))
  assert.equal(shadow.needsUpdate, false)
  assert(scene.environmentIntensity < sky)
  lights.setHour(hour, 'auto', 'rain')
  assert(shadow.needsUpdate)
  assert.deepEqual(wet(), unlit)
  lights.setHour(hour, 'auto', 'rain', 0, 1, true)
  assert(key.position.x < 0)
  lights.setHour(hour, 'auto', 'snow', 0, 1)
  assert.equal(lights.air.flash, 0)
  lights.setHour(hour, 'auto', 'rain')
  assert.deepEqual(wet(), unlit)
})

test('only an explicit rainy view can start with lightning held still', () => {
  assert.ok(startView('?scene=rain&lightning=hold&view=9').frozen)
  for (const link of ['?scene=rain', '?scene=rain&lightning=play', '?scene=snow&lightning=hold',
    '?scene=rain&clearing=play&lightning=hold']) assert.equal(startView(link).frozen, false)
})

test('snow can accumulate, reverse or melt while the day and lamps stay independent', () => {
  const clock = createClock(17, 'rain')
  clock.setCityLights('off')
  clock.toggle()
  clock.lightning('still')
  assert.equal(clock.flash, 1)
  assert(clock.key('KeyX'))
  assert.equal(clock.weather, 'snow')
  assert.equal(clock.cover, 0)
  assert.equal(clock.flash, 0)
  clock.advance(snowSeconds / 4)
  assert.equal(clock.cover, 0.25)
  assert.equal(clock.coverDirection, 1)
  clock.key('KeyX')
  assert.equal(clock.coverDirection, -1)
  clock.advance(snowSeconds)
  assert.equal(clock.cover, 0)
  assert.equal(clock.coverDirection, 0)
  assert.equal(clock.cityLights, 'off')
  assert(clock.playing && clock.hour > 17)
  clock.toggleCover()
  clock.advance(snowSeconds + 1)
  assert.equal(clock.cover, 1)
  assert.equal(clock.coverDirection, 0)
  clock.toggleCover()
  clock.setCover(0.43)
  clock.advance(1)
  assert.equal(clock.cover, 0.43)
  assert.equal(clock.coverDirection, 0)
  clock.key('KeyB')
  clock.advance(clearingSeconds / 2)
  assert.equal(clock.clearing, 0.5)
  assert.equal(clock.cover, 0)
  clock.key('KeyX')
  assert.equal(clock.clearing, 0)
  assert.equal(clock.clearingDirection, 0)
  clock.setWeather('cloud')
  assert.equal(clock.coverDirection, 0)
  assert.equal(clock.cover, 0)
  clock.recall(scenes[3])
  assert.equal(clock.cover, firstSnow)
})

test('only a snow link can override the amount of snow', () => {
  assert.equal(startView('?scene=snow&cover=play').cover, 'play')
  assert.equal(startView('?scene=snow&cover=92&low=1').cover, 0.92)
  assert.equal(startView('?scene=snow&cover=0').cover, 0)
  assert.equal(startView('?scene=snow&cover=102').cover, 1)
  for (const link of ['?scene=snow', '?scene=snow&cover=', '?scene=snow&cover=bad', '?scene=rain&cover=play'])
    assert.equal(startView(link).cover, firstSnow)
})

test('footprints count distance walked, skip camera cuts and flight, and melt away', () => {
  const track = footsteps()
  const move = (x: number, air = false, snow = true) => track.update(x, 0, 0, air, snow)
  move(0)
  move(0.2)
  move(0.2)
  assert.equal(track.count, 0)
  move(0.4)
  move(0.75)
  move(1)
  assert.equal(track.count, 2)
  move(30)
  move(30.5, true)
  move(31, true)
  move(31.5)
  move(0)
  assert.equal(track.count, 2)
  move(0.5)
  assert.equal(track.count, 3)
  move(0.5, false, false)
  assert.equal(track.count, 0)
  move(10)
  assert.equal(track.count, 0)
})
