import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera } from 'three/webgpu'
import { tourFrame, tourFrames } from '../tools/tour.ts'
import { frame } from '../tools/views.ts'
import { trackCuts } from '../viewer/history.ts'
import { origin } from '../viewer/scene.ts'

test('the moving reference uses the exact recorded camera, including take boundaries', () => {
  const poses = Array.from({ length: tourFrames }, (_, i) => tourFrame(i, '512x288'))
  const track = frame({ frames: poses.map((p) => p.view) }, 0)
  const moving = new PerspectiveCamera()
  const still = new PerspectiveCamera()
  const cut = trackCuts()
  let images = 0
  const changes: string[] = []
  const observed: number[] = []
  for (const pose of poses) {
    track.frameCamera!(moving, origin)
    if (cut(moving, pose.hour)) changes.push(pose.name)
    if (pose.index >= 0) assert.equal(pose.index, images++)
    if (!pose.observe) continue
    observed.push(pose.hour)
    frame(pose.view, pose.hour).frameCamera!(still, origin)
    assert(moving.position.equals(still.position))
    assert(moving.quaternion.equals(still.quaternion))
    assert(moving.projectionMatrix.equals(still.projectionMatrix))
  }
  assert.deepEqual(changes, ['entrance', 'crown', 'royal-mile', 'arcade', 'rain'])
  assert.equal(images, 900)
  assert.deepEqual(
    observed,
    [5.7, 6.1, 6.5, 12.2, 12.6, 13, 17.7, 18.1, 18.5, 0.2, 0.6, 1, 1.4, 1.8, 2.2],
  )
  assert.throws(() => track.frameCamera!(moving, origin), /Missing camera pose/)
  for (const index of [-1, 1.25, tourFrames, NaN])
    assert.throws(() => tourFrame(index, '512x288'), RangeError)
})
