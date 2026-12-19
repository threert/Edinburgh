import * as T from 'three/webgpu'
import { court } from './close-grade.ts'

// The daylight survey fills the gap beside the bank with a triangulated
// slope. Cut out its paving and sub-base before laying the stair. Retain
// full UV and colour interpolation on cut faces at the four borders.
export function cutClose(g: T.BufferGeometry) {
  const p = g.getAttribute('position')
  const { x0, x1, start, end } = court
  const faces: number[] = []
  for (let k = 0; k < p.count; k += 3) {
    if (
      Math.max(p.getX(k), p.getX(k + 1), p.getX(k + 2)) <= x0 ||
      Math.min(p.getX(k), p.getX(k + 1), p.getX(k + 2)) >= x1 ||
      Math.max(p.getY(k), p.getY(k + 1), p.getY(k + 2)) <= start ||
      Math.min(p.getY(k), p.getY(k + 1), p.getY(k + 2)) >= end ||
      Math.min(p.getZ(k), p.getZ(k + 1), p.getZ(k + 2)) > 86.85
    )
      continue
    faces.push(k)
  }
  if (!faces.length) return
  // The two plane coordinates must be the first channels, irrespective
  // of the order in which attributes arrived from the survey.
  const attributes = Object.entries(g.attributes).sort(
    ([a], [b]) => Number(b === 'position') - Number(a === 'position'),
  )
  const planes = [
    [0, x0, 1],
    [0, x1, -1],
    [1, start, 1],
    [1, end, -1],
  ] as const
  const vertex = (i: number) =>
    attributes.flatMap(([, a]) => Array.from({ length: a.itemSize }, (_, q) => a.getComponent(i, q)))
  const append: number[][] = []
  for (const f of faces) {
    let inside = [vertex(f), vertex(f + 1), vertex(f + 2)]
    for (const [axis, limit, sign] of planes) {
      if (!inside.length) break
      const kept: number[][] = [],
        rest: number[][] = []
      let a = inside.at(-1)!
      for (const b of inside) {
        const da = (a[axis]! - limit) * sign,
          db = (b[axis]! - limit) * sign
        if (da * db < 0) {
          const t = da / (da - db)
          const v = a.map((n, i) => n + (b[i]! - n) * t)
          kept.push(v)
          rest.push(v)
        }
        if (db <= 0) kept.push(b)
        if (db >= 0) rest.push(b)
        a = b
      }
      for (let j = 2; j < kept.length; j++) append.push(kept[0]!, kept[j - 1]!, kept[j]!)
      inside = rest
    }
  }
  const n = p.count - 3 * faces.length + append.length
  let offset = 0
  for (const [key, a] of attributes) {
    const w = a.itemSize,
      values = new Float32Array(n * w)
    let write = 0,
      from = 0
    for (const i of [...faces, p.count]) {
      values.set(a.array.subarray(from * w, i * w), write)
      write += (i - from) * w
      from = i + 3
    }
    for (const v of append) for (let j = 0; j < w; j++) values[write++] = v[offset + j]!
    g.setAttribute(key, new T.BufferAttribute(values, w))
    offset += w
  }
}
