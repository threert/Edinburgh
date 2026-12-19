import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { shadowMode } from '../walk/shadows.ts'
import { readBuffer } from '../walk/stream.ts'
import { touchWalk } from '../walk/touch.ts'

test('two thumbs move and look independently, with no residual velocity or tap after a drag', () => {
  const taps: string[] = []
  let turn = 0
  const pad = touchWalk((x) => { turn += x }, (code) => taps.push(code))
  pad.press(1, 100, 300, 0, 800)
  pad.press(2, 700, 300, 0, 800)
  assert.ok(pad.drag(1, 100, 200, 400))
  assert.deepEqual(pad.stick, { forward: 1, right: 0, run: true })
  pad.drag(2, 740, 260, 400)
  assert.ok(turn > 0)
  pad.lift(2, 110, 400, false)
  assert.ok(pad.stick.run)
  pad.lift(1, 160, 400, false)
  assert.deepEqual(pad.stick, { forward: 0, right: 0, run: false })
  pad.press(3, 0, 0, 300, 800)
  pad.drag(3, 30, 0, 400)
  pad.clear()
  pad.lift(3, 800, 400, false)
  pad.press(4, 600, 50, 800, 800)
  pad.lift(4, 900, 400, true)
  assert.deepEqual(pad.stick, { forward: 0, right: 0, run: false })
  assert.deepEqual(taps, [])
})

test('touch taps pick day/night, weather, tour or viewpoint. Holding still toggles lighting', () => {
  const taps: string[] = []
  const pad = touchWalk(() => {}, (code) => taps.push(code))
  for (const [x, y, ms] of [[1, 1, 50], [700, 1, 70], [1, 300, 50], [700, 300, 90], [650, 300, 600]] as const) {
    pad.press(5, x, y, 0, 800)
    pad.lift(5, ms, 400, false)
  }
  assert.deepEqual(taps, ['KeyN', 'KeyX', 'KeyM', 'Tab', 'KeyL'])
})

test('raster sunlight follows the same world vector, and a mode switch restores traced light selection', () => {
  const renderer = { shadowMap: { enabled: false }, rayTracingEnabled: true }
  const scene = new T.Scene()
  const day = new T.DirectionalLight()
  const light = new T.PointLight()
  const unshadowed = new T.PointLight()
  day.shadow.autoUpdate = false
  day.castShadow = light.castShadow = true
  scene.add(day, light, unshadowed)
  const c = new T.PerspectiveCamera()
  c.position.set(49, 19, 30)
  const choose = shadowMode(renderer as unknown as T.WebGPURenderer, scene)
  const sky = new T.Vector3(80, 30, 60)
  for (const enabled of [true, false, false, true]) {
    day.position.copy(sky)
    renderer.rayTracingEnabled = enabled
    choose(c)
    assert.equal(renderer.shadowMap.enabled, !enabled)
    assert.equal(light.castShadow, enabled)
    assert.equal(unshadowed.castShadow, false)
    assert.equal(day.shadow.autoUpdate, !enabled)
    assert.ok(day.position.clone().sub(day.target.position).distanceTo(sky) < 1e-8)
    if (enabled) assert.equal(day.target.position.length(), 0)
  }
})

test('streaming uses the decoded length even when compressed size differs, rejecting incomplete downloads', async () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2]))
      controller.enqueue(new Uint8Array([3, 4, 5]))
      controller.close()
    },
  })
  const progress: number[] = []
  const response = new Response(body, { headers: { 'Content-Length': '3' } })
  assert.deepEqual(new Uint8Array(await readBuffer(response, 5, (n) => progress.push(n))), new Uint8Array([1, 2, 3, 4, 5]))
  assert.deepEqual(progress, [2, 5])
  await assert.rejects(readBuffer(new Response('x'), 2, () => {}), /interrupted/)
  await assert.rejects(readBuffer(new Response('xx'), 1, () => {}), /larger/)
  await assert.rejects(readBuffer(new Response('', { status: 404 }), 3, () => {}), /HTTP 404/)
})
