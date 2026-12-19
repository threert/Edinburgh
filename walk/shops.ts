import * as T from 'three/webgpu'
import type { Practical } from './arcade.ts'
import type { District } from './district.ts'
import type { Display } from './rooms.ts'

type Pt = [u: number, depth: number, height: number]
const finish = { side: T.DoubleSide, vertexColors: true }
const oak = 0x523324,
  mahogany = 0x391f19,
  brass = 0xc29a55,
  paper = 0xdac5a2,
  linen = 0xbbad95
const bindings = [0x6d2020, 0x1c4f47, 0x27405d, 0x7f4b23, 0xab7945, 0x282328, 0x573f42, 0x6b7c74]
const drapes = [0x786056, 0x654038, 0x23413c, 0x484441, 0x554233, 0x1f2c39]

// One batch per material, including the reflected and shadow-casting geometry.
// All dimensions below are in metres in the local plane of the measured glass.
class Batch {
  xyz: number[] = []
  rgb: number[] = []
  tint = new T.Color()
  a = new T.Vector3()
  along = new T.Vector3()
  back = new T.Vector3()
  basis(a: T.Vector3, b: T.Vector3, n: T.Vector3) {
    this.a.copy(a)
    this.along.subVectors(b, a).normalize()
    this.back.copy(n).negate()
  }
  face(colour: number, a: Pt, b: Pt, c: Pt, d: Pt, shade = 1) {
    const t = this.tint.setHex(colour).multiplyScalar(shade)
    for (const [u, v, w] of [a, b, c, a, c, d]) {
      this.xyz.push(
        this.a.x + u * this.along.x + v * this.back.x,
        this.a.y + u * this.along.y + v * this.back.y,
        this.a.z + w,
      )
      this.rgb.push(t.r, t.g, t.b)
    }
  }
  box(colour: number, x: number, y: number, z: number, w: number, d: number, h: number) {
    const a: Pt = [x, y, z],
      b: Pt = [x + w, y, z],
      c: Pt = [x + w, y + d, z],
      e: Pt = [x, y + d, z]
    const A: Pt = [x, y, z + h],
      B: Pt = [x + w, y, z + h],
      C: Pt = [x + w, y + d, z + h],
      E: Pt = [x, y + d, z + h]
    this.face(colour, a, b, B, A)
    this.face(colour, b, c, C, B)
    this.face(colour, c, e, E, C)
    this.face(colour, e, a, A, E)
    this.face(colour, A, B, C, E)
    this.face(colour, e, c, b, a)
  }
  lathe(colour: number, x: number, y: number, z: number, bottom: number, top: number, h: number, count = 12) {
    function vertex(i: number, r: number, dz: number): Pt {
      const phi = (i * 2 * Math.PI) / count
      return [x + Math.cos(phi) * r, y + Math.sin(phi) * r, z + dz]
    }
    for (let i = 0; i < count; i++)
      this.face(colour, vertex(i, bottom, 0), vertex(i + 1, bottom, 0), vertex(i + 1, top, h), vertex(i, top, h))
  }
  mount(city: T.Group, name: string, material: T.MeshStandardMaterial) {
    if (!this.xyz.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    city.add(mesh)
  }
}

export function shopfronts(street: Pick<District, 'clear' | 'elevation'>) {
  return (city: T.Group, signs: Practical[]): Display => {
    const timber = new Batch(),
      metal = new Batch(),
      silk = new Batch()
    const shades = [new Batch(), new Batch(), new Batch()]
    function add(a: T.Vector3, b: T.Vector3, c: T.Vector3, n: T.Vector3, seed: number) {
      const width = a.distanceTo(b),
        height = c.z - a.z
      if (height < 1.76 || width < 0.52 || width > 3.3 || Math.abs(n.z) > 0.01) return false
      const mid = a.clone().lerp(b, 0.5).addScaledVector(n, 1.25)
      const sill = a.z - street.elevation(mid.x, mid.y)
      if (sill < -0.12 || sill > 1.56 || !street.clear(mid.x, mid.y)) return false
      for (const batch of [timber, metal, silk, ...shades]) batch.basis(a, b, n)
      let state = (seed ^ (seed >>> 16)) >>> 0
      const random = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        return state / 4294967296
      }
      function pick(palette: number[]) {
        return palette[Math.floor(random() * palette.length)]!
      }
      const end = 0.472,
        cove = Math.min(height * 0.16, 0.414)
      const wood = random() < 0.56 ? mahogany : oak
      const trim = pick(drapes)
      const plinth = 0.1 + Math.max(0, 0.53 - sill)
      const type = Math.floor(random() * 3)
      const bay = shades[type]!
      // The glazing stays in place. Only the shadow box behind it is new.
      timber.box(wood, 0, 0.019, 0, width, end - 0.02, plinth)
      timber.box(wood, 0, 0.019, 0, 0.029, end, height)
      timber.box(wood, width - 0.029, 0.019, 0, 0.029, end, height)
      timber.box(wood, 0, 0.019, height - 0.055, width, end, 0.055)
      timber.box(wood, 0, 0.019, height - cove, width, 0.047, 0.047)
      timber.box(0x3b2921, 0, end, 0, width, 0.016, height)
      metal.box(brass, 0, 0.018, plinth - 0.028, width, 0.009, 0.012)
      const panes = Math.max(2, Math.round(width / 0.295))
      for (let i = 1; i < panes; i++)
        timber.box(wood, (width * i) / panes - 0.01, 0.017, height - cove, 0.02, 0.04, cove)
      const pleats = Math.ceil(width / 0.021)
      const fabric = (i: number, t: number): Pt => {
        const u = i / pleats
        return [u * width, 0.424 + 0.023 * Math.cos(u * width * 53 + t * 0.526), t * (height - 0.07) + 0.045]
      }
      for (let i = 0; i < pleats; i++)
        silk.face(type === 1 ? linen : trim, fabric(i, 0), fabric(i + 1, 0), fabric(i + 1, 1), fabric(i, 1))
      // Antique books, bindings, gilt bands and a linen pendant.
      function shelf(l: number, r: number, z: number) {
        timber.box(wood, l, 0.145, z - 0.043, r - l, 0.259, 0.043)
        metal.box(brass, l, 0.144, z - 0.022, r - l, 0.009, 0.004)
        let x = l + 0.023
        while (x < r - 0.092) {
          const w = 0.021 + 0.041 * random(),
            h = 0.143 + 0.126 * random(),
            y = 0.168 + 0.044 * random()
          const colour = pick(bindings)
          timber.box(colour, x, y, z, w, 0.166, h)
          timber.face(
            paper,
            [x + 0.002, y + 0.01, z + h + 0.001],
            [x + w - 0.002, y + 0.01, z + h + 0.001],
            [x + w - 0.002, y + 0.165, z + h + 0.001],
            [x + 0.002, y + 0.165, z + h + 0.001],
          )
          if (random() < 0.74)
            for (const f of [0.16, 0.81])
              metal.face(
                brass,
                [x, y - 0.001, z + h * f],
                [x + w, y - 0.001, z + h * f],
                [x + w, y - 0.001, z + h * f + 0.006],
                [x, y - 0.001, z + h * f + 0.006],
              )
          x += w + 0.002 + random() * 0.006
        }
      }
      const podium = Math.min(height * 0.37, plinth + 0.398)
      if (type !== 1) shelf(0.032, width - 0.032, plinth + 0.054)
      shelf(0.032, width - 0.032, podium)
      if (width > 0.95 && height - podium > 1.3) shelf(0.033, width * 0.48, podium + 0.34)
      const x = width * (width > 0.95 ? 0.722 : 0.5),
        z = (height + podium) * 0.5 + 0.073
      const r = Math.min(0.174, width * 0.255)
      metal.lathe(brass, x, 0.224, z + 0.19, 0.009, 0.009, height - 0.22 - z, 8)
      metal.lathe(brass, x, 0.224, z + 0.17, 0.042, 0.025, 0.081)
      metal.lathe(brass, x, 0.224, z - 0.008, r + 0.004, r + 0.004, 0.014, 20)
      bay.lathe(0xffe8c1, x, 0.224, z, r, r * 0.46, 0.207, 20)
      // A luminous disc inside the shade, visible from street level.
      bay.lathe(0xfff2db, x, 0.224, z + 0.015, r * 0.9, 0.001, 0.014, 20)
      return true
    }
    function finishShops() {
      timber.mount(city, 'Display cases', new T.MeshStandardMaterial({ ...finish, roughness: 0.478 }))
      metal.mount(city, 'Brass fittings', new T.MeshStandardMaterial({ ...finish, metalness: 0.82, roughness: 0.29 }))
      silk.mount(city, 'Pleated linen', new T.MeshStandardMaterial({ ...finish, roughness: 0.929 }))
      for (const [i, shade] of shades.entries()) {
        if (!shade.xyz.length) continue
        const material = new T.MeshStandardMaterial({
          ...finish,
          roughness: 0.67,
          emissive: 0xffae59,
          emissiveIntensity: 0,
        })
        shade.mount(city, 'Pendant lamps', material)
        signs.push({ material, start: 0.049 + i * 0.109, intensity: 7.57 - i * 0.87 })
      }
    }
    return { add, finish: finishShops }
  }
}
