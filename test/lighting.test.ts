import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { cycleFrames, dayTick, steps } from '../tools/cycle.ts'
import { clockText, createClock } from '../viewer/clock.ts'
import { trackCuts } from '../viewer/history.ts'
import { createLighting, wrapHour } from '../viewer/lighting.ts'
import { mapWindows, windowMap } from '../viewer/windows.ts'

test('clock starts paused, steps through all presets and wraps in both directions', () => {
  const clock = createClock()
  assert.equal(clock.advance(60), 12)
  for (const h of [17.5, 0, 6.5, 12]) {
    assert(clock.key('KeyT'))
    assert.equal(clock.hour, h)
  }
  clock.key('KeyN')
  assert.equal(clock.hour, 0)
  clock.key('BracketLeft')
  assert.equal(clock.hour, 23)
  clock.key('BracketRight')
  assert.equal(clock.hour, 0)
  clock.key('KeyN')
  assert.equal(clock.hour, 12)
  assert.equal(clock.key('KeyW'), false)
  assert.equal(clockText(0), '00:00')
  assert.equal(clockText(390), '06:30')
  assert.equal(clockText(1439), '23:59')
  assert.throws(() => wrapHour(Number.NaN), RangeError)
})

test('auto playback is time based, wraps at midnight and stops on a manual seek', () => {
  const clock = createClock(23.5)
  clock.key('KeyP')
  assert.equal(clock.advance(5), 0.5)
  assert.equal(clock.advance(120), 0.5)
  clock.seek(7.25)
  assert(!clock.playing)
  assert.equal(clock.advance(10), 7.25)
  clock.toggle()
  clock.key('KeyN')
  assert.equal(clock.advance(10), 0)
})

test('city lights toggle independently of the clock and stay pinned during playback', () => {
  const clock = createClock(0)
  assert.equal(clock.cityLights, 'auto')
  clock.toggle()
  assert(clock.key('KeyL'))
  assert.equal(clock.cityLights, 'off')
  assert.equal(clock.advance(60), 12)
  assert.equal(clock.cityLights, 'off')
  clock.key('KeyL')
  assert.equal(clock.cityLights, 'on')
  clock.key('KeyL', true)
  assert.equal(clock.cityLights, 'auto')
  clock.key('KeyL')
  assert.equal(clock.cityLights, 'on')
  assert(clock.playing)
  clock.seek(4)
  assert.equal(clock.cityLights, 'on')
  clock.setCityLights('auto')
  assert(!clock.playing)
  assert.equal(clock.hour, 4)
})

test('switching the city at a fixed hour leaves the sky and solar shadow unchanged', () => {
  const scene = new T.Scene()
  const city = new T.Group()
  scene.add(city)
  const lamp = new T.MeshStandardMaterial({ emissive: 0xffaa64 })
  const pane = new T.MeshStandardMaterial({ emissive: 0xffffff, emissiveMap: windowMap() })
  const lighting = createLighting(scene, city, new T.Texture(), new T.Texture(), [
    { material: lamp, intensity: 2 },
    { material: pane, intensity: 0 },
  ])
  const sun = scene.children.find((l) => l instanceof T.DirectionalLight)
  assert(sun)
  const lights = city.children.filter((l) => l instanceof T.SpotLight || l instanceof T.PointLight)
  assert.equal(lights.length, 10)
  for (const hour of [0, 12, 17.5]) {
    lighting.setHour(hour)
    const powers = () => [
      ...lights.map((l) => l.intensity),
      lamp.emissiveIntensity,
      pane.emissiveIntensity,
    ]
    const auto = powers()
    const sky = (): number[] => [
      sun.intensity,
      ...sun.position.toArray(),
      scene.environmentIntensity,
      lighting.exposure,
    ]
    const original = sky()
    sun.shadow.needsUpdate = false
    lighting.setHour(hour, 'off')
    assert(powers().every((power) => power === 0))
    assert.deepEqual(sky(), original)
    lighting.setHour(hour, 'on')
    assert(powers().every((power) => power > 0))
    assert.deepEqual(sky(), original)
    lighting.setHour(hour)
    assert.deepEqual(powers(), auto)
    assert.equal(sun.shadow.needsUpdate, false)
  }
})

test('moving the sun and changing emitters preserves the scene and HDR textures', () => {
  const scene = new T.Scene()
  const city = new T.Group()
  scene.add(city)
  const sky = new T.Texture()
  const clouds = new T.Texture()
  const lamp = new T.MeshStandardMaterial({ emissive: 0xffaa64, emissiveIntensity: 2 })
  const window = new T.MeshStandardMaterial({ emissive: 0xffffff, emissiveMap: windowMap() })
  const lighting = createLighting(scene, city, clouds, sky, [
    { material: lamp, intensity: 2 },
    { material: window, intensity: 0 },
  ])
  const key = scene.children.find((l) => l instanceof T.DirectionalLight)
  assert(key)
  const spots = city.children.filter((l) => l instanceof T.SpotLight)
  const bulbs = city.children.filter((l) => l instanceof T.PointLight)
  assert.equal(key.userData.angularDiameter, 0.5357)
  assert([...spots, ...bulbs].every((l) => l.userData.radius === 0.02))
  assert.equal(spots.length, 2)
  assert(bulbs.length > 0 && bulbs.every((l) => l.intensity === 0))
  const day = key.position.clone()
  const background = scene.backgroundNode
  const brightness = scene.environmentIntensity
  const daylight = key.color.clone()
  const ids = city.children.map((l) => l.id)
  lighting.setHour(17.5)
  assert(key.position.y > 0 && key.position.y < day.y)
  assert(key.color.g < daylight.g)
  lighting.setHour(0)
  assert(key.position.y > 0 && key.position.z * day.z < 0)
  assert(spots.every((l) => l.intensity > 0 && l.castShadow))
  assert(bulbs.every((l) => l.intensity > 0 && l.distance > 0))
  assert(lamp.emissiveIntensity > 2 && window.emissiveIntensity > 0)
  assert(scene.environmentIntensity < brightness)
  const midnight = key.position.clone()
  lighting.setHour(24)
  assert(key.position.equals(midnight))
  for (let minute = 0; minute < 1440; minute++) {
    lighting.setHour(minute / 60)
    assert(key.position.toArray().every(Number.isFinite))
    assert(key.intensity >= 0 && lighting.exposure > 0 && scene.environmentIntensity > 0)
  }
  lighting.setHour(12)
  assert(key.position.equals(day) && key.color.equals(daylight))
  assert.equal(scene.environmentIntensity, brightness)
  assert.equal(lamp.emissiveIntensity, 2)
  assert.equal(window.emissiveIntensity, 0)
  assert.deepEqual(
    city.children.map((l) => l.id),
    ids,
  )
  assert.equal(scene.background, clouds)
  assert.equal(scene.backgroundNode, background)
  assert.equal(scene.environment, sky)
  assert.equal(sky.version + clouds.version, 0)
})

test('a window uses one light level across its diagonal and leaves trim unlit', () => {
  const g = new T.BufferGeometry()
  const positions = [
    1, 2, 3, 2, 2, 3, 2, 2, 4, 1, 2, 3, 2, 2, 4, 1, 2, 4, 4, 0, 0, 5, 0, 0, 5, 0, 1,
  ]
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const uv = new T.BufferAttribute(new Float32Array(18), 2)
  g.setAttribute('uv', uv)
  mapWindows(g)
  for (let i = 1; i < 6; i++) assert.equal(uv.getX(i), uv.getX(0))
  const map = windowMap()
  for (let i = 6; i < 9; i++) assert.equal(uv.getX(i), 0.5 / map.image.width)
  assert.deepEqual([...g.getAttribute('position').array], positions)
})

test('temporal AA keeps continuous motion across midnight and rejects lighting and view cuts', () => {
  const changed = trackCuts()
  const camera = new T.PerspectiveCamera()
  assert(changed(camera, 23.99))
  camera.position.x += 0.15
  camera.rotateY(0.01)
  assert(!changed(camera, 0.01))
  assert(changed(camera, 12))
  assert(!changed(camera, 12))
  assert(changed(camera, 17.5))
  assert(!changed(camera, 17.51))
  camera.position.z += 10
  assert(changed(camera, 17.51))
  camera.rotateY(0.5)
  assert(changed(camera, 17.51))
  const q = camera.quaternion
  q.set(-q.x, -q.y, -q.z, -q.w)
  assert(!changed(camera, 17.51))
  camera.fov = 30
  assert(changed(camera, 17.51))
})

test('a five-minute scrub cuts history at every minute, including across midnight', () => {
  const camera = new T.PerspectiveCamera()
  for (let minute = 0; minute < 1440; minute++) {
    for (const delta of [-5, -4, 4, 5]) {
      const changed = trackCuts()
      changed(camera, minute / 60)
      const next = ((minute + delta + 1440) % 1440) / 60
      assert.equal(changed(camera, next), Math.abs(delta) === 5, `${minute} + ${delta}`)
    }
  }
})

test('fixed-step playback captures the requested instants across midnight', () => {
  assert.equal(steps, 3600)
  assert.equal(cycleFrames, steps + 22)
  assert.deepEqual(
    [5.5, 6, 6.5, 12, 17.5, 18, 0, 5].map(dayTick),
    [75, 150, 225, 1050, 1875, 1950, 2850, 3600],
  )
  for (const hour of [-0.5, 24, NaN]) assert.throws(() => dayTick(hour), RangeError)
})

test('street shadows need room for every bulb and preserve the three temporal lights', () => {
  const scene = new T.Scene()
  const city = new T.Group()
  const glass = new T.Mesh()
  const frame = new T.Mesh()
  glass.castShadow = frame.castShadow = true
  city.add(glass, frame)
  const lighting = createLighting(scene, city, new T.Texture(), new T.Texture(), [], [glass])
  scene.add(city)
  lighting.setHour(0)
  const casters = () => {
    const lights: T.Light[] = []
    scene.traverseVisible((obj) => {
      if (obj instanceof T.Light && obj.castShadow) lights.push(obj)
    })
    return lights
  }
  const primary = casters()
  assert.deepEqual(primary.map((l) => l.type), ['DirectionalLight', 'SpotLight', 'SpotLight'])
  const bulbs = city.children.filter((obj) => obj instanceof T.PointLight)
  assert.equal(bulbs.length, 8)
  const original = bulbs.map((b) => b.position.toArray())
  const power = bulbs.map((b) => b.intensity)
  for (const limit of [0, 3, 10]) assert.equal(lighting.setShadowLimit(limit), false)
  assert.equal(lighting.setShadowLimit(11), true)
  assert.deepEqual(casters(), [...primary, ...bulbs])
  assert.equal(glass.castShadow, false)
  assert.equal(frame.castShadow, true)
  assert.deepEqual(bulbs[0]?.position.toArray(), [47.63, 331.214, 91.531])
  assert(bulbs.every((b, i) => b.position.distanceTo(new T.Vector3(...original[i]!)) > 0))
  assert.deepEqual(bulbs.map((b) => b.intensity), power)
  lighting.setHour(12)
  assert(bulbs.every((b) => !b.intensity && b.castShadow))
  assert.equal(lighting.setShadowLimit(11), false)
  lighting.setHour(0)
  assert.equal(lighting.setShadowLimit(0), true)
  assert.deepEqual(casters(), primary)
  assert.equal(glass.castShadow, true)
  assert.equal(frame.castShadow, true)
  assert.deepEqual(bulbs.map((b) => b.position.toArray()), original)
  assert.deepEqual(bulbs.map((b) => b.intensity), power)
})
