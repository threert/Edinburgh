import * as T from 'three/webgpu'
import footprints from './scene/surroundings.json' with { type: 'json' }
import { close } from './close.ts'
import type { Practical } from './arcade.ts'
import { sashUV } from './drapery.ts'
import { Elevation, furnishings, installFrontages } from './millwork.ts'
import { tenement, courtReturn } from './tenements.ts'
import { landmarks } from './landmarks.ts'
import { streetFurniture } from './street-furniture.ts'

// Survey positions in metres. Source and licence in notices/README.md.
// Batches are world geometry shared by the raster, shadow and ray passes.
type Point = [x: number, y: number, z: number]
type Tint = readonly [number, number, number]
class Batch {
  positions: number[] = []
  colors: number[] = []
  texcoords: number[] = []
  polygon(color: Tint, points: Point[], width: number, height: number, textile?: number) {
    for (const i of points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      const p = points[i]!
      this.positions.push(...p)
      this.colors.push(...color)
      if (textile !== undefined) sashUV(this.texcoords, textile, i === 1 || i === 2, i > 1)
      else this.texcoords.push(i === 1 || i === 2 ? width : 0, i > 1 ? height : 0)
    }
  }
  mount(root: T.Group, material: T.MeshStandardMaterial) {
    if (!this.positions.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.texcoords, 2))
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, material)
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
  }
}

const sandstones: Tint[] = [
  [0.098, 0.074, 0.053],
  [0.146, 0.117, 0.091],
  [0.186, 0.147, 0.108],
  [0.104, 0.096, 0.08],
  [0.124, 0.096, 0.062],
  [0.146, 0.134, 0.111],
  [0.097, 0.083, 0.069],
]
const slate: Tint = [0.027, 0.03, 0.038]
const coping: Tint = [0.212, 0.198, 0.171]
const soot: Tint = [0.036, 0.026, 0.018]
const glass: Tint = [0.017, 0.024, 0.032]
const lightPalette = [0xffb876, 0xffd3a5, 0xffa867, 0xffe5c5, 0xabbcdd]
export async function skyline(
  city: T.Group,
  signs: Practical[],
  map: (name: string) => Promise<T.Texture>,
  fabric: T.Texture,
) {
  const ashlar = new Batch(),
    roofs = new Batch(),
    mouldings = new Batch(),
    dark = new Batch()
  const lit = lightPalette.map(() => new Batch())
  const street = furnishings()
  close(street)
  landmarks(street)
  courtReturn(street)
  streetFurniture(city, street)
  for (const { edge, eaves, floor, ridge, osm } of footprints) {
    let state = 0
    for (const c of osm) state = (state * 31 + c.charCodeAt(0)) | 0
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    const points: T.Vector2[] = []
    let range = Infinity
    for (let i = 0; i < edge.length; i += 2) {
      const x = edge[i]!,
        y = edge[i + 1]!
      points.push(new T.Vector2(x, y))
      range = Math.min(range, Math.hypot(Math.max(Math.abs(x) - 60, 0), Math.max(Math.abs(y - 320) - 30, 0)))
    }
    const h = eaves - floor
    const rows = Math.max(1, Math.round(h / (3.1 + 0.58 * random())))
    const storey = h / rows
    const colour = sandstones[Math.floor(random() * sandstones.length)]!
    const spacing = 2.45 + random() * 0.96
    const outline = points.map((a, i) => {
      const next = points[(i + 1) % points.length]!,
        prev = points[(i + points.length - 1) % points.length]!
      const u = a.clone().sub(prev),
        v = next.clone().sub(a)
      const w = Math.min(u.length() * 0.24, v.length() * 0.24, 1.62, (ridge - eaves) * 0.678)
      const tangent = u.normalize().add(v.normalize()).normalize()
      return new T.Vector2(a.x - w * tangent.y, a.y + w * tangent.x)
    })
    const peak = (i: number): Point => [outline[i]!.x, outline[i]!.y, ridge]
    for (const triangle of T.ShapeUtils.triangulateShape(points.slice(), []))
      roofs.polygon(slate, triangle.map(peak), 3, 4)
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length,
        a = points[i]!,
        b = points[j]!
      const width = a.distanceTo(b)
      if (width < 0.01) continue
      const dx = (b.x - a.x) / width,
        dy = (b.y - a.y) / width
      const at = (x: number, z: number, depth: number): Point => [
        a.x + dx * x + dy * depth,
        a.y + dy * x - dx * depth,
        z,
      ]
      function panel(
        batch: Batch,
        tint: Tint,
        x: number,
        right: number,
        z: number,
        top: number,
        depth: number,
        repeat = 0,
        textile?: number,
      ) {
        batch.polygon(
          tint,
          [at(x, z, depth), at(right, z, depth), at(right, top, depth), at(x, top, depth)],
          repeat ? (right - x) / repeat : 1,
          repeat ? (top - z) / repeat : 1,
          textile,
        )
      }
      roofs.polygon(
        slate,
        [at(0, eaves, 0), at(width, eaves, 0), peak(j), peak(i)],
        width / 3.81,
        (ridge - eaves) / 3.81,
      )
      if (tenement(street, osm, new Elevation(a.x, a.y, dx, dy), width, eaves, ridge)) continue
      panel(ashlar, colour, 0, width, floor - 5, eaves, 0, 3.12)
      if (osm === '42400728') continue
      if (width < 1.6) continue
      // Retain the cornice and apartment rhythm along the descending
      // street. Cull details on the distant, enclosed courtyard walls.
      const onStreet = a.x < -154 && Math.abs((a.y + b.y) / 2 - 321) < 17.5 && (dy > 0.22 || dx * (a.y - 321) > 0)
      if (range < 88 || onStreet) {
        panel(mouldings, coping, -0.1, width + 0.1, eaves - 0.225, eaves + 0.17, 0.128)
        panel(mouldings, soot, 0, width, eaves - 0.31, eaves - 0.22, 0.08)
        panel(mouldings, coping, 0, width, floor + storey - 0.16, floor + storey + 0.009, 0.097)
      }
      if (width > 6 && ridge - eaves > 1.05) {
        // Masonry stacks extend through the slate roof.
        for (let k = 0.95; k < width - 1; k += 9.6) {
          const height = ridge + random() * 1.74
          const v = [at(k, eaves, -1.8), at(k + 0.87, eaves, -1.8), at(k + 0.87, eaves, -1.3), at(k, eaves, -1.3)]
          const upper = v.map(([x, y]): Point => [x, y, height])
          for (let s = 0; s < 4; s++) {
            const q = (s + 1) % 4
            mouldings.polygon(colour, [v[s]!, v[q]!, upper[q]!, upper[s]!], 1, 1)
          }
          mouldings.polygon(soot, upper, 1, 1)
        }
      }
      if (range > 150 && !onStreet) continue
      const count = Math.max(1, Math.floor(width / spacing + 0.39))
      for (let col = 0; col < count; col++) {
        const centre = ((col + 0.5) * width) / count
        const half = Math.min(0.56, (width / count) * 0.208)
        for (let row = 0; row < rows; row++) {
          const base = floor + row * storey
          const lo = base + 0.24 * storey,
            hi = base + (row === rows - 1 ? 0.746 : 0.808) * storey
          const window = random() < 0.32 ? lit[Math.floor(random() * lit.length)]! : dark
          const left = centre - half,
            right = centre + half
          if (range < 54) {
            panel(mouldings, soot, left - 0.085, right + 0.085, lo - 0.15, hi + 0.137, 0.057)
            panel(mouldings, coping, left - 0.13, right + 0.13, lo - 0.124, lo + 0.018, 0.163)
            panel(mouldings, coping, left - 0.09, right + 0.09, hi, hi + 0.12, 0.147)
            panel(mouldings, colour, left, right, (lo + hi) * 0.5 - 0.029, (lo + hi) * 0.5 + 0.029, 0.136)
            panel(mouldings, colour, centre - 0.037, centre + 0.037, lo, hi, 0.134)
          }
          // Reuse the recessed window material without adding a draw call
          // or an extra light to each distant apartment.
          panel(window, glass, left, right, lo, hi, 0.099, 0, window === dark ? undefined : state)
        }
      }
    }
  }
  await installFrontages(city, signs, map, fabric, street)
  const finish = { side: T.DoubleSide, vertexColors: true }
  ashlar.mount(
    city,
    new T.MeshStandardMaterial({
      ...finish,
      map: await map('blocks'),
      color: new T.Color().setScalar(1 / 0.414),
      roughness: 0.834,
    }),
  )
  roofs.mount(
    city,
    new T.MeshStandardMaterial({
      ...finish,
      map: await map('roof'),
      color: new T.Color().setScalar(1 / 0.425),
      roughness: 0.735,
    }),
  )
  mouldings.mount(city, new T.MeshStandardMaterial({ ...finish, roughness: 0.82 }))
  dark.mount(city, new T.MeshStandardMaterial({ ...finish, roughness: 0.298, metalness: 0.176 }))
  lit.forEach((windows, i) => {
    const material = new T.MeshStandardMaterial({
      ...finish,
      emissive: lightPalette[i]!,
      emissiveMap: fabric,
      emissiveIntensity: 0,
      roughness: 0.298,
      metalness: 0.176,
    })
    windows.mount(city, material)
    signs.push({ material, start: 0.077 + i * 0.117, intensity: [1.67, 1.32, 2.19, 1.0, 0.58][i]! })
  })
}
