import * as T from 'three/webgpu'
import type { District } from './district.ts'
import { roadCentre } from './traffic.ts'

// Surveyed sett courses end on a transverse joint. Continue across the flat
// graded base underneath them. Downhill is approximately -X and +Y.
// Individual top faces and their dressed shoulders break up grazing reflections.
export function setts(street: Pick<District, 'elevation'>) {
  const p: number[] = [],
    rgb: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  let state = 130403
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const edge = (u: number, v: number) => {
    const x = -50.263 + u + 0.02987 * v
    const y = roadCentre(x) + v
    // Don't interpolate an adjacent raised kerb into a road stone.
    const z = street.elevation(x, roadCentre(x) + T.MathUtils.clamp(v, -3.69, 3.69))
    return { x, y, z }
  }
  type Point = ReturnType<typeof edge>
  function face(a: Point, b: Point, c: Point, d: Point, k: number) {
    const start = p.length / 3
    for (const { x, y, z } of [a, b, c, d]) {
      p.push(x, y, z)
      rgb.push(0.042 * k, 0.036 * k, 0.032 * k)
      uv.push(x / 2.25, y / 2.25)
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  for (let r = 0; r < 415; r++) {
    const right = -r * 0.169 - 0.006
    let v = -3.958
    while (v < 3.956) {
      const h = Math.min(3.958 - v, 0.195 + 0.172 * rand())
      const hi = 3.958 - v - h < 0.124 ? 3.958 : v + h
      const w = 0.159 + 0.004 * rand(),
        low = v + 0.004,
        high = hi - 0.004
      const k = 0.662 + rand() * 0.706,
        a = 0.007 + 0.005 * rand()
      const depth = 0.013 + rand() * 0.004
      const crown = rand() * 0.006 - 0.003,
        tilt = rand() * 0.005 - 0.0025
      const base: Point[] = [],
        top: Point[] = []
      for (const [i, j] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const x = (i > 0 ? right : right - w) + rand() * 0.004,
          y = (j > 0 ? high : low) + rand() * 0.003
        const b = edge(x, y),
          t = edge(x - i * a, y - j * a)
        b.z -= 0.004
        t.z += depth + i * tilt + j * crown
        base.push(b)
        top.push(t)
      }
      face(top[0]!, top[1]!, top[2]!, top[3]!, k)
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        face(base[i]!, base[j]!, top[j]!, top[i]!, k * 0.864)
      }
      v = hi
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
