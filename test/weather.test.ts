import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { createClock } from '../viewer/clock.ts'
import { createLighting } from '../viewer/lighting.ts'
import { scenes } from '../viewer/weather.ts'

test('a lighting scene recalls the hour and automatic lights, weather alone keeps playback', () => {
  const clock = createClock()
  clock.setCityLights('off')
  clock.toggle()
  for (const { weather } of scenes) {
    assert(clock.key('KeyV'))
    assert.equal(clock.weather, weather)
    assert.equal(clock.hour, 12)
    assert.equal(clock.cityLights, 'off')
    assert(clock.playing)
  }
  for (const { weather, hour } of scenes) {
    assert(clock.key('KeyG'))
    assert.equal(clock.weather, weather)
    assert.equal(clock.hour, hour)
    assert.equal(clock.cityLights, 'auto')
    assert(!clock.playing)
  }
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
