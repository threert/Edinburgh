import * as T from 'three/webgpu'
import type { Moment } from './relight.ts'

// The luminaire centres in the survey's Z-up metres.
// Short range exterior bulbs, the three deep vaults and the cathedral pair
// are different loads on the same street circuit.
export const fixtures = [
  { at: [-32.677, 302.023, 90.364], cd: 49, range: 10, radius: 0.04, bank: -1 },
  { at: [-39.98, 302.505, 90.364], cd: 49, range: 10, radius: 0.04, bank: 0 },
  { at: [-47.282, 302.987, 90.364], cd: 49, range: 10, radius: 0.04, bank: 0 },
  { at: [-23.39, 305.71, 89.67], cd: 35, range: 11, radius: 0.038, bank: 1 },
  { at: [-20.81, 305.54, 89.67], cd: 35, range: 11, radius: 0.038, bank: 1 },
  { at: [15.849, 302.256, 90.293], cd: 32, range: 9, radius: 0.02, bank: 2 },
  { at: [47.63, 331.214, 91.531], cd: 56, range: 12, radius: 0.045, bank: 3 },
  { at: [48.076, 335.688, 91.531], cd: 56, range: 12, radius: 0.045, bank: 3 },
] as const

export type Fixture = {
  light: T.PointLight
  glass: T.MeshStandardMaterial[]
}

export function outlets(city: T.Group): Fixture[] {
  return fixtures.map(({ at, radius, range, bank }) => {
    const light = new T.PointLight(bank < 1 ? 0xffbf84 : bank === 3 ? 0xffcc98 : 0xffac65, 0, range, 2)
    light.position.fromArray(at)
    light.castShadow = true
    light.shadow.autoUpdate = false
    light.userData.radius = radius
    city.add(light)
    return { light, glass: [] }
  })
}

// One source primitive can contain lights from multiple streets. Retain
// the original attributes, triangles, pivots and unselected geometry.
export function partition(g: T.BufferGeometry) {
  const p = g.getAttribute('position')
  const indices: number[][] = Array.from({ length: fixtures.length + 1 }, () => [])
  const centre = new T.Vector3()
  const vertex = new T.Vector3()
  for (let i = 0; i < p.count; i += 3) {
    centre
      .fromBufferAttribute(p, i)
      .add(vertex.fromBufferAttribute(p, i + 1))
      .add(vertex.fromBufferAttribute(p, i + 2))
      .multiplyScalar(1 / 3)
    const index = fixtures.findIndex(({ at }) => centre.distanceToSquared(vertex.fromArray(at)) < 0.46 ** 2)
    indices[index + 1]!.push(i, i + 1, i + 2)
  }
  return indices
}

export function splitFixtures(city: T.Group, g: T.BufferGeometry, mat: T.MeshStandardMaterial, lamps: Fixture[]) {
  const [other, ...byLight] = partition(g)
  for (const [index, indices] of byLight.entries()) {
    if (!indices.length) continue
    const section = new T.BufferGeometry()
    for (const [name, attribute] of Object.entries(g.attributes)) section.setAttribute(name, attribute)
    section.setIndex(indices)
    const lamp = lamps[index]!
    const material = mat.clone()
    material.emissive.copy(lamp.light.color)
    const casing = new T.Mesh(section, material)
    // This thin luminous envelope surrounds the analytic point source.
    // The opaque mounting, stem and base retain their original shadows.
    casing.castShadow = false
    casing.receiveShadow = true
    city.add(casing)
    lamp.glass.push(material)
  }
  g.setIndex(other!)
  return other!.length > 0
}

export type Practical = { material: T.MeshStandardMaterial; intensity: number; start: number }
export type Atmosphere = (scene: T.Scene, sun: T.DirectionalLight) => (state: Moment) => void
export function installSky(scene: T.Scene, lamps: Fixture[], signs: Practical[], atmosphere: Atmosphere) {
  const sun = new T.DirectionalLight(0xffe4c7, 1)
  sun.castShadow = true
  sun.userData.angularDiameter = 0.5357
  sun.shadow.autoUpdate = false
  scene.add(sun)
  const update = atmosphere(scene, sun)
  const ramp = T.MathUtils.smoothstep
  return (state: Moment) => {
    update(state)
    const { street } = state
    for (const [i, { light, glass }] of lamps.entries()) {
      const spec = fixtures[i]!
      const start = 0.1 + 0.18 * spec.bank
      const enabled = spec.bank !== 3 || (state.porch & (i === 6 ? 1 : 2)) !== 0
      const power = spec.bank < 0 ? Number(state.lamp) : enabled ? ramp(street, start, start + 0.21) : 0
      light.intensity = spec.cd * power
      for (const bulb of glass) bulb.emissiveIntensity = 5.5 * power
    }
    for (const item of signs) {
      item.material.emissiveIntensity = item.intensity * ramp(street, item.start, item.start + 0.24)
    }
  }
}
