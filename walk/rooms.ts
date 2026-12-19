import * as T from 'three/webgpu'
import { drapery, sashUV } from './drapery.ts'
import type { Practical } from './arcade.ts'

// Shallow, opaque curtain recesses behind the survey's paired window
// triangles. Their lighting is ordinary emissive material in both renderers.
// The original glass and masonry remain in front of the curtains.
export type Display = {
  add(a: T.Vector3, b: T.Vector3, c: T.Vector3, normal: T.Vector3, seed: number): boolean
  finish(): void
}
export function roomRecesses(city: T.Group, signs: Practical[], display?: Display) {
  const colors = [0xffc890, 0xffac67, 0xffe6bb, 0xffd199, 0xb7d6ff, 0xffe7d2]
  const rooms = colors.map(() => ({ positions: [] as number[], uv: [] as number[] }))
  const sides: number[] = []
  const v = new T.Vector3()
  function add(g: T.BufferGeometry) {
    const p = g.getAttribute('position')
    const same = (i: number, j: number) => p.getX(i) === p.getX(j) && p.getY(i) === p.getY(j) && p.getZ(i) === p.getZ(j)
    for (let i = 0; i + 5 < p.count; i += 3) {
      if (!same(i, i + 3) || !same(i + 2, i + 4)) continue
      const a = v.fromBufferAttribute(p, i).clone()
      const b = new T.Vector3().fromBufferAttribute(p, i + 1)
      const c = new T.Vector3().fromBufferAttribute(p, i + 2)
      const d = new T.Vector3().fromBufferAttribute(p, i + 5)
      i += 3
      const size = b.distanceTo(a)
      if (size < 0.22 || size > 4 || Math.abs(a.z - b.z) > 0.05 || Math.abs(c.z - a.z) < 0.35) continue
      const centre = a.clone().lerp(c, 0.5)
      // Mix both street axes and the storey to break up vertical stripes.
      const seed =
        Math.imul(Math.round(centre.x * 2), 73856093) ^
        Math.imul(Math.round(centre.y * 2), 19349663) ^
        Math.imul(Math.floor(centre.z / 3.1), 83492791)
      const slot = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 28
      const shop = Math.abs(c.z - a.z) > 1.75 || (size > 0.9 && size < 1.23 && Math.abs(c.z - a.z) < 1.1)
      if (!shop && slot > 7) continue
      const room = rooms[shop ? slot % 4 : slot % rooms.length]!
      const corners = [a, b, c, d]
      const normal = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(d, a)).normalize()
      if (Math.abs(normal.z) > 0.3) continue
      if (shop && display?.add(a, b, c, normal, seed)) continue
      const inset = corners.map((corner) => corner.clone().addScaledVector(normal, -Math.min(0.16, size * 0.14)))
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4
        for (const pos of [corners[j]!, corners[k]!, inset[k]!, corners[j]!, inset[k]!, inset[j]!])
          sides.push(pos.x, pos.y, pos.z)
      }
      for (const j of [0, 1, 2, 0, 2, 3]) {
        const pos = inset[j]!
        room.positions.push(pos.x, pos.y, pos.z)
        sashUV(room.uv, seed, j === 1 || j === 2, j >= 2 === c.z > a.z)
      }
    }
  }
  function finish() {
    display?.finish()
    const map = drapery()
    function mesh(pos: number[], material: T.MeshStandardMaterial, uv?: number[]) {
      if (!pos.length) return
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.computeVertexNormals()
      const wall = new T.Mesh(g, material)
      wall.castShadow = wall.receiveShadow = true
      city.add(wall)
    }
    mesh(sides, new T.MeshStandardMaterial({ color: 0x473127, side: T.DoubleSide, roughness: 0.78 }))
    rooms.forEach((room, i) => {
      const material = new T.MeshStandardMaterial({
        color: 0x4c4137,
        emissive: colors[i]!,
        emissiveMap: map,
        emissiveIntensity: 0,
        side: T.DoubleSide,
        roughness: 0.87,
      })
      if (display) {
        material.map = map
        material.color.set(0x7c6f61)
      }
      mesh(room.positions, material, room.uv)
      signs.push({ material, intensity: [3.15, 2.22, 1.96, 3.04, 0.87, 1.525][i]!, start: i * 0.115 })
    })
    return map
  }
  return { add, finish }
}
