import assert from 'node:assert/strict'
import test from 'node:test'
import { SkinnedMesh, Vector3, type Group } from 'three/webgpu'
import { unpack } from './rig.ts'
import { seat, walkingRig } from '../walk/citizen.ts'
import { cast } from '../walk/footpath.ts'
import { umbrella } from '../walk/umbrella.ts'

const point = (root: Group, name: string) => root.getObjectByName(name)!.getWorldPosition(new Vector3())

test('the visor is a coating on the original indexed skin and the helmet follows the head rigidly', async () => {
  const { scene, maps, images, textures } = await unpack('space-marine')
  const id = maps.extensions.KHR_materials_clearcoat.clearcoatTexture.index
  const mask = images[textures[id]!.source]!
  assert.equal(mask.toString('ascii', 1, 4), 'PNG')
  assert.deepEqual([mask.readUInt32BE(16), mask.readUInt32BE(20)], [2048, 2048])
  const skins: SkinnedMesh[] = []
  scene.traverse((o) => {
    if (o instanceof SkinnedMesh) skins.push(o)
  })
  assert.equal(skins.length, 1)
  const skin = skins[0]!,
    g = skin.geometry
  assert.equal(g.index!.count, 900000)
  const head = skin.skeleton.bones.findIndex((b) => b.name === 'Head')
  const weights = g.getAttribute('skinWeight'),
    joints = g.getAttribute('skinIndex'),
    p = g.getAttribute('position')
  let count = 0
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 1.76) continue
    let sum = 0
    for (let j = 0; j < 4; j++) if (joints.getComponent(i, j) === head) sum += weights.getComponent(i, j)
    assert.ok(sum > 0.9999, 'flex in the helmet')
    count++
  }
  assert.ok(count > 3500)
})

test('every pavement model retains the full rig, PBR inputs and private pose state', async () => {
  const names = new Set(cast.map((x) => x.model))
  assert.equal(names.size, 4)
  for (const name of names) {
    const { scene, animations, maps } = await unpack(name)
    const mesh = scene.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh
    assert.ok(
      maps.normalTexture &&
        maps.pbrMetallicRoughness.baseColorTexture &&
        maps.pbrMetallicRoughness.metallicRoughnessTexture,
    )
    assert.deepEqual(animations.map((a) => a.name).sort(), ['run', 'walk'])
    assert.equal(mesh.skeleton.bones.length, 24)
    assert.ok(mesh.geometry.index!.count >= 60000 && mesh.geometry.index!.count <= 72000)
    const person = walkingRig(scene, animations, () => 0)
    const body = { x: 2, y: -1, yaw: 0.32, speed: 1.23, cycle: 0.29, seconds: 1, parasol: 0 }
    person.pose(body)
    const coasting = point(scene, 'LeftHand')
    const cover = umbrella(person.root, person.hand, 0x921531)
    person.pose({ ...body, parasol: 1 })
    cover(1)
    const held = point(scene, 'LeftHand')
    assert.ok(held.z > coasting.z + 0.08 && held.z > 1 && held.z < 1.4)
    const anchor = person.root.children.at(-1)!.getWorldPosition(new Vector3())
    assert.ok(anchor.distanceTo(held) < 0.061)
    person.pose(body)
    assert.ok(coasting.distanceTo(point(scene, 'LeftHand')) < 1e-5)
  }
})

test('drivers are seated in cab coordinates with hands at the steering wheel and feet at the pedals', async () => {
  for (const name of ['teacher', 'man-in-t-shirt']) {
    const { scene } = await unpack(name)
    const rig = seat(scene)
    assert.ok(point(rig, 'Hips').distanceTo(new Vector3(0.014, 0, 0.916)) < 1e-5)
    assert.ok(point(rig, 'Head').z > 1.35 && point(rig, 'Head').z < 1.58)
    for (const side of ['Left', 'Right']) {
      const hand = point(rig, side + 'Hand')
      assert.ok(hand.distanceTo(new Vector3(0.384, side === 'Left' ? 0.17 : -0.17, 1.319)) < 0.1)
      const foot = point(rig, side + 'Foot')
      assert.ok(foot.x > 0.43 && foot.x < 0.67 && foot.z < 0.6)
    }
  }
})
