import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three/webgpu'
import { addShelter } from '../tools/shelter.ts'
import { parseGrid, shelterGrid } from '../walk/assets.ts'
import { fixtures, outlets, partition, installSky } from '../walk/arcade.ts'
import { makeCab, roadProfile } from '../walk/cab.ts'
import { still } from '../walk/relight.ts'
import { seasons, site } from '../walk/daylight.ts'

const scene = join(import.meta.dirname, '../walk/scene')
const grid = (name: string) => parseGrid(JSON.parse(readFileSync(join(scene, name + '.json'), 'utf8')))
function uint16(name: string) {
  const f = readFileSync(join(scene, name + '.bin'))
  return new Uint16Array(f.buffer, f.byteOffset, f.byteLength / 2)
}
test('one physical lamp per glass cluster, with independent cathedral loads', () => {
  const city = new T.Group()
  const lamps = outlets(city)
  const positions = fixtures.flatMap(({ at: [x, y, z] }) => [x, y, z, x + 0.04, y, z, x, y + 0.05, z])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([...positions, 0, 0, 0, 1, 0, 0, 0, 1, 0], 3))
  const ids = partition(g)
  assert.equal(ids.length, 9)
  assert.ok(ids.every((entry) => entry.length === 3))
  assert.equal(new Set(ids.flat()).size, positions.length / 3 + 3)
  for (const lamp of lamps) lamp.glass.push(new T.MeshStandardMaterial())
  const world = new T.Scene()
  world.environment = new T.Texture()
  const light = installSky(world, lamps, [], seasons(site.latitude, site.declination, site.heading))
  for (const porch of [0, 1, 2, 3]) {
    light({ ...still(), porch })
    for (const [i, { light: bulb, glass }] of lamps.entries()) {
      const on = i < 6 || (porch & (1 << (i - 6))) !== 0
      assert.equal(bulb.intensity, on ? fixtures[i]!.cd : 0)
      assert.equal(glass[0]!.emissiveIntensity > 0, on)
      assert.equal(bulb.decay, 2)
      assert.ok(bulb.castShadow && bulb.distance > 0)
    }
  }
  light(still(13.24))
  assert.ok(lamps.every((l) => l.light.intensity === 0))
  const day = world.environmentIntensity
  light(still(20.11))
  assert.ok(day > world.environmentIntensity && world.environmentIntensity > 0)
})

test('shelter follows the highest overlapping surface in both windings', () => {
  const field = new Float32Array(16)
  const map = { ox: -2, oy: -2, width: 4, height: 4, scale: 1 }
  addShelter(map, field, new Float32Array([-2, -2, 5, 2, -2, 5, -2, 2, 5, -2, -2, 8, -2, 2, 8, 2, -2, 8]))
  assert.equal(field[0], 8)
  assert.equal(field[15], 0)
  const source = uint16('shelter')
  const { ox, oy, width, height, scale } = shelterGrid
  assert.equal(source.length, width * height)
  const top = (x: number, y: number) =>
    T.DataUtils.fromHalfFloat(source[Math.floor((x - ox) * scale) + width * Math.floor((y - oy) * scale)]!)
  assert.ok(top(-33.4, 301.5) > 90)
  assert.ok(top(-35.5, 310.3) < 87.1)
})

test('car follows survey paving continuously and only rigid transforms change', () => {
  const profile = roadProfile(grid('paving-height'), uint16('paving-height'))
  const city = new T.Group()
  const car = makeCab(city, profile)
  const vehicles = car.body.children.slice()
  let previous = profile(0)
  for (let i = 0; i <= 18 * 30; i++) {
    const next = profile(i / 30)
    assert.ok(next.z > 80 && next.z < 110 && Math.abs(next.z - previous.z) < 0.17)
    assert.ok(Math.abs(next.roll) < 0.18 && Math.abs(next.pitch) < 0.18)
    previous = next
  }
  for (const time of [-1, 2, 8, 17.9, 18, 23]) {
    car.update({ ...still(), traffic: time })
    assert.ok(car.body.visible)
    assert.ok(car.body.children.every((part, i) => part === vehicles[i]))
    assert.ok(car.headlights.every((l) => l.castShadow && l.intensity > 0 === (time >= 0 && time < 18)))
    assert.equal(car.root.position.x, profile(Math.max(0, Math.min(18, time))).x)
  }
  car.update({ ...still(), traffic: 8, headlights: false })
  assert.equal(car.headlights.length, 2)
  assert.ok(car.headlights.every((l) => l.intensity === 0))
})
