import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { PerspectiveCamera } from 'three/webgpu'
import { cullingSpheres } from '../tools/bounds.ts'
import spheres from '../geometry/spheres.json' with { type: 'json' }
import { installNavigation } from '../viewer/navigation.ts'
import { parseBlocks, parseGrid } from '../viewer/assets.ts'

const scene = join(import.meta.dirname, '../viewer/scene')
const json = (name: string): unknown =>
  JSON.parse(readFileSync(join(scene, name + '.json'), 'utf8'))

test('all mesh groups are complete triangles with the expected attributes', () => {
  const parts = parseBlocks(json('city'))
  let triangles = 0,
    meshes = 0
  for (const { name, groups } of parts) {
    let size = 0
    for (const [count, tag, roughness, metalness, emission, tint] of groups) {
      assert(count > 0 && count % 3 === 0, tag)
      assert(Number.isFinite(roughness) && Number.isFinite(metalness))
      if (emission) assert.equal(tint?.length, 3)
      triangles += count / 3
      meshes++
      size += count * (3 + 3 + 3 + 2) * Float32Array.BYTES_PER_ELEMENT
    }
    assert.equal(statSync(join(scene, name)).size, size)
  }
  assert.equal(triangles, 3950000)
  assert.equal(meshes, 133)
})

test('cached culling spheres match the restored city in draw order', () => {
  assert.deepEqual(spheres, cullingSpheres(), 'Refresh the spheres with node tools/bounds.ts')
})

test('ground and paving use the declared grid resolutions', () => {
  for (const [grid, bytes] of [
    ['ground', 4],
    ['paving-height', 2],
  ] as const) {
    const { width, height, scale } = parseGrid(json(grid))
    assert(scale > 0)
    assert.equal(statSync(join(scene, grid + '.bin')).size, width * height * bytes)
  }
})

test('invalid mesh records and height grids are rejected at the asset boundary', () => {
  const block = (group: unknown) => ({ parts: [{ name: 'block0.bin', groups: [group] }] })
  assert.throws(() => parseBlocks(block([4, 'plain', 0.5, 0, 0])), /mesh blocks/)
  assert.throws(() => parseBlocks(block([3, 'lamp', 0.5, 0, 1])), /mesh blocks/)
  assert.throws(() => parseBlocks(block([3, '../stone', 0.5, 0, 0])), /mesh blocks/)
  assert.throws(() => parseGrid({ ox: 0, oy: 0, width: 5, height: 5, scale: 0 }), /height grid/)
})

test('the walk rig supports free travel, optional collisions and flight without a GPU', async (t) => {
  function stub(key: 'window' | 'document' | 'fetch', value: unknown) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  stub('window', new EventTarget())
  stub('document', new EventTarget())
  stub('fetch', async (url: string) => {
    assert.match(url, /^\/scene\/(ground|paving-height)\.(bin|json)$/)
    return new Response(readFileSync(join(scene, url.slice('/scene/'.length))))
  })
  const camera = new PerspectiveCamera(66, 16 / 9)
  const { pose, advanceWalker, views } = await installNavigation(camera, new EventTarget())
  function key(code: string, down = true) {
    window.dispatchEvent(Object.assign(new Event(down ? 'keydown' : 'keyup'), { code }))
  }
  function press(code: string) {
    key(code)
    key(code, false)
  }
  const home = pose()
  press('KeyZ')
  advanceWalker(1 / 30)
  assert(views.low && pose().eye < home.eye && pose().eye > home.eye - 0.2)
  for (let i = 0; i < 38; i++) advanceWalker(1 / 30)
  assert(Math.abs(pose().eye - (home.eye - 1.04)) < 0.015)
  assert(pose().pitch < 0)
  press('Digit9')
  assert.equal(views.low, true)
  key('ArrowLeft')
  advanceWalker(1 / 30)
  key('ArrowLeft', false)
  const aimed = pose()
  views.toggleLow()
  for (let i = 0; i < 38; i++) advanceWalker(1 / 30)
  assert.equal(pose().yaw, aimed.yaw)
  assert.equal(pose().pitch, aimed.pitch)
  assert(pose().eye > aimed.eye + 1)
  press('KeyZ')
  press('Home')
  assert.equal(views.low, false)
  assert.deepEqual(pose(), home)
  const unique = new Set<string>()
  for (let i = 1; i <= 9; i++) {
    press('Digit' + i)
    assert.equal(views.index, i - 1)
    unique.add(pose().x + ',' + pose().y)
    assert(pose().eye > 80 && pose().eye < 95)
  }
  assert.equal(unique.size, 9)
  for (const view of [4, 7, 9]) {
    press('Digit' + view)
    const wide = pose()
    camera.aspect = 390 / 844
    window.dispatchEvent(new Event('resize'))
    assert(Math.abs(pose().yaw - wide.yaw) > 0.25)
    assert.equal(pose().x, wide.x)
    assert.equal(pose().y, wide.y)
    key('ArrowLeft')
    advanceWalker(1 / 30)
    key('ArrowLeft', false)
    const manual = pose()
    camera.aspect = 16 / 9
    window.dispatchEvent(new Event('resize'))
    assert.deepEqual(pose(), manual)
    views.select(view - 1)
    assert.deepEqual(pose(), wide)
  }
  function walk() {
    press('Digit5')
    const start = pose()
    key('KeyS')
    key('ShiftLeft')
    for (let i = 0; i < 15; i++) advanceWalker(1 / 30)
    key('KeyS', false)
    key('ShiftLeft', false)
    return Math.hypot(pose().x - start.x, pose().y - start.y)
  }
  assert(!home.collision)
  assert(Math.abs(walk() - 3.1) < 1e-5)
  press('KeyC')
  assert(walk() < 1.2)
  press('KeyC')
  press('Home')
  press('KeyF')
  key('KeyE')
  for (let i = 0; i < 10; i++) advanceWalker(1 / 30)
  assert(pose().flying && pose().eye > home.eye + 1.9)
  window.dispatchEvent(new Event('blur'))
  const altitude = pose().eye
  advanceWalker(1 / 30)
  assert.equal(pose().eye, altitude)
  press('KeyR')
  assert.deepEqual(pose(), home)
})

test('on a touchscreen the left thumb walks, the right thumb looks and a double tap changes the view', async (t) => {
  function stub(key: 'window' | 'document' | 'fetch' | 'innerWidth', value: unknown) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  stub('window', new EventTarget())
  stub('document', new EventTarget())
  stub('innerWidth', 960)
  stub('fetch', async (url: string) => new Response(readFileSync(join(scene, url.slice('/scene/'.length)))))
  const { pose, advanceWalker } = await installNavigation(new PerspectiveCamera(), new EventTarget())
  function finger(type: string, pointerId: number, clientX: number, clientY: number) {
    window.dispatchEvent(Object.assign(new Event(type), { pointerType: 'touch', pointerId, clientX, clientY, button: 0 }))
  }
  // The stick: pushed to its rim, it runs (as Shift does).
  const start = pose()
  finger('pointerdown', 1, 120, 420)
  finger('pointermove', 1, 120, 340)
  for (let i = 0; i < 15; i++) advanceWalker(1 / 30)
  finger('pointerup', 1, 120, 340)
  assert(Math.abs(Math.hypot(pose().x - start.x, pose().y - start.y) - 3.1) < 1e-5)
  const stopped = pose()
  advanceWalker(1 / 30)
  assert.equal(pose().x, stopped.x)
  // The other thumb looks.
  finger('pointerdown', 2, 700, 300)
  finger('pointermove', 2, 760, 300)
  finger('pointerup', 2, 760, 300)
  assert(Math.abs(pose().yaw - (stopped.yaw - 60 * 1.4 * 0.0023)) < 1e-9)
  // A double tap there: the next viewpoint.
  for (let i = 0; i < 2; i++) {
    finger('pointerdown', 3 + i, 700, 300)
    finger('pointerup', 3 + i, 700, 300)
  }
  assert.deepEqual([pose().x, pose().y], [-28, 318])
  assert(!pose().locked)
})
