import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { parseGrid, read, type HeightGrid } from './assets.ts'
import type { Moment } from './relight.ts'

// Z-up metres. Local +X is the cab's direction of travel and +Y is left.
type Material = T.MeshStandardMaterial
type Point = [number, number, number]
const speed = 9.25,
  start = 80,
  wheelbase = 2.86,
  radius = 0.348
export const lane = (x: number) => 310.5 + 0.05 * Math.sqrt((x - 8) ** 2 + 24)

export function roadProfile(grid: HeightGrid, heights: Uint16Array) {
  const { width, height, scale, ox, oy } = grid
  function sample(x: number, y: number) {
    const i = (x - ox) * scale,
      j = (y - oy) * scale
    const a = Math.floor(i),
      b = Math.floor(j),
      k = a + b * width
    if (a < 0 || b < 0 || a + 1 >= width || b + 1 >= height) throw Error('Invalid route')
    const mix = T.MathUtils.lerp
    return (
      70 +
      0.001 *
        mix(mix(heights[k]!, heights[k + 1]!, i - a), mix(heights[k + width]!, heights[k + width + 1]!, i - a), j - b)
    )
  }
  return (seconds: number) => {
    const x = start - speed * seconds
    const xf = x - wheelbase / 2,
      xr = x + wheelbase / 2
    const yf = lane(xf),
      yr = lane(xr)
    const lf = sample(xf, yf - 0.792),
      rf = sample(xf, yf + 0.792)
    const lr = sample(xr, yr - 0.792),
      rr = sample(xr, yr + 0.792)
    return {
      x,
      y: lane(x),
      z: (lf + rf + lr + rr) * 0.25,
      yaw: Math.atan2(yf - yr, -wheelbase),
      pitch: Math.atan((lr + rr - lf - rf) / (2 * wheelbase)),
      roll: Math.atan((lf + lr - rf - rr) / 3.168),
      spin: (speed * seconds) / radius,
    }
  }
}

// Merge rigid parts with the same finish. Only the four hubs and the
// chassis have changing transforms. No per-frame geometry uploads.
export function parts() {
  const batches = new Map<Material, T.BufferGeometry[]>()
  function add(m: Material, g: T.BufferGeometry, p: Point, rot: Point = [0, 0, 0]) {
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot, 'ZYX')))
    g.translate(...p)
    let a = batches.get(m)
    if (!a) batches.set(m, (a = []))
    a.push(g.index ? g.toNonIndexed() : g)
  }
  function box(m: Material, size: Point, p: Point, r = 0, rot?: Point) {
    add(m, r ? new RoundedBoxGeometry(...size, r > 0.09 ? 3 : 1, r) : new T.BoxGeometry(...size), p, rot)
  }
  function rod(m: Material, a: Point, b: Point, r: number) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const v = end.clone().sub(start)
    const g = new T.CylinderGeometry(r, r, v.length(), 8)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()))
    add(m, g, start.lerp(end, 0.5).toArray())
  }
  function finish() {
    const group = new T.Group()
    for (const [m, geometries] of batches) {
      const mesh = new T.Mesh(mergeGeometries(geometries, false), m)
      mesh.castShadow = !m.transparent
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
  return { box, add, rod, finish }
}

export function makeCab(city: T.Group, profile: ReturnType<typeof roadProfile>) {
  const mix = (color: number, roughness: number, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const enamel = mix(0x111821, 0.185, 0.33)
  const trim = mix(0xbac1c6, 0.23, 0.91)
  const rubber = mix(0x0c0c0d, 0.73)
  const cloth = mix(0x342b26, 0.91)
  const glass = new T.MeshStandardMaterial({
    color: 0x16232c,
    roughness: 0.104,
    transparent: true,
    opacity: 0.48,
    metalness: 0.18,
    depthWrite: false,
    side: T.DoubleSide,
  })
  glass.userData.threeRTThinReflection = true
  const dash = mix(0x202225, 0.6)
  const front = mix(0xf1e6cc, 0.15),
    rear = mix(0xae0e0c, 0.18),
    amber = mix(0xff9c12, 0.23)
  front.emissive.set(0xffebc9)
  rear.emissive.set(0xff1812)
  amber.emissive.set(0xffac25)
  const root = new T.Group()
  city.add(root)
  const { box, add, rod, finish } = parts()
  // The bonnet, running boards, upper belt, inset cabin and boot.
  box(rubber, [4.38, 1.38, 0.22], [0, 0, 0.28], 0.08)
  box(enamel, [4.49, 1.69, 0.56], [0, 0, 0.712], 0.2)
  box(enamel, [3.18, 1.78, 0.34], [-0.44, 0, 0.948], 0.145)
  box(enamel, [1.63, 1.38, 0.43], [1.42, 0, 0.84], 0.2, [0, 0.046, 0])
  box(enamel, [0.72, 1.62, 0.54], [-1.86, 0, 0.856], 0.21)
  box(enamel, [2.57, 1.565, 0.175], [-0.496, 0, 1.734], 0.087)
  box(trim, [2.48, 1.585, 0.026], [-0.496, 0, 1.693], 0.012)
  box(glass, [0.028, 1.455, 0.742], [0.883, 0, 1.381], 0, [0, -0.54, 0])
  box(glass, [0.028, 1.486, 0.646], [-1.87, 0, 1.392], 0, [0, 0.418, 0])
  box(dash, [0.42, 1.5, 0.17], [0.745, 0, 1.08], 0.07)
  rod(trim, [1.085, 0, 1.073], [0.687, 0, 1.701], 0.017)
  rod(enamel, [1.095, -0.72, 1.055], [1.095, 0.72, 1.055], 0.042)
  box(enamel, [0.16, 0.58, 0.178], [0.447, 0, 1.897], 0.054)
  box(amber, [0.095, 0.534, 0.146], [0.493, 0, 1.908], 0.031)
  // Lettering is part of the physical roof light, visible in reflections.
  const glyphs = [
    [7, 2, 2, 2, 2],
    [2, 5, 7, 5, 5],
    [5, 5, 2, 5, 5],
    [7, 2, 2, 2, 7],
  ]
  glyphs.forEach((rows, k) =>
    rows.forEach((bits, row) => {
      for (let j = 0; j < 3; j++)
        if (bits & (4 >> j))
          box(rubber, [0.005, 0.024, 0.024], [0.542, 0.025 * (4 * k + j - 7), 1.908 + 0.024 * (2 - row)])
    }),
  )
  const headlights: T.SpotLight[] = []
  const wheels: T.Group[] = []
  for (const s of [-1, 1]) {
    const y = s * 0.813
    box(enamel, [2.02, 0.164, 0.8], [-0.14, y, 0.668], 0.08)
    box(rubber, [2.16, 0.28, 0.094], [-0.025, y, 0.252], 0.042)
    box(trim, [2.09, 0.036, 0.052], [0, y * 1.16, 0.29], 0.014)
    box(trim, [2.97, 0.024, 0.036], [-0.446, y * 1.105, 1.042], 0.011)
    box(glass, [2.335, 0.021, 0.625], [-0.47, y * 0.948, 1.375], 0, [s * 0.124, 0, 0])
    rod(enamel, [-1.984, y, 1.07], [-1.724, y * 0.9, 1.703], 0.072)
    rod(enamel, [1.09, y, 1.066], [0.694, y * 0.91, 1.696], 0.061)
    rod(enamel, [-0.415, y, 1.065], [-0.403, y * 0.91, 1.692], 0.055)
    rod(trim, [-1.33, y, 1.075], [-1.33, y * 0.91, 1.681], 0.019)
    rod(trim, [-1.8, y * 0.918, 1.68], [0.701, y * 0.918, 1.68], 0.018)
    for (const x of [-1.035, -0.398, 0.873]) box(rubber, [0.016, 0.014, 0.703], [x, s * 0.897, 0.674])
    for (const x of [-0.863, -0.19]) box(trim, [0.183, 0.042, 0.04], [x, s * 0.917, 0.933], 0.018)
    rod(trim, [0.764, y, 1.136], [0.764, s * 1.009, 1.211], 0.018)
    box(enamel, [0.121, 0.196, 0.118], [0.816, s * 1.002, 1.239], 0.055)
    box(trim, [0.023, 0.167, 0.094], [0.76, s * 1.002, 1.239], 0.011)
    for (const x of [-1.47, -0.056]) {
      box(cloth, [0.206, 0.592, 0.646], [x, s * 0.395, 1.076], 0.084, [0, -0.16, 0])
      box(cloth, [0.172, 0.331, 0.225], [x - 0.059, s * 0.395, 1.417], 0.08)
    }
    // Front wings, lights and small indicators.
    box(enamel, [1.342, 0.427, 0.563], [1.54, s * 0.71, 0.683], 0.205)
    box(enamel, [1.164, 0.402, 0.537], [-1.51, s * 0.718, 0.693], 0.187)
    for (const [x, r, m] of [
      [2.181, 0.15, trim],
      [2.213, 0.132, rubber],
      [2.232, 0.114, front],
    ] as const)
      add(m, new T.CylinderGeometry(r, r, 0.045, 24), [x, s * 0.697, 0.735], [0, 0, Math.PI / 2])
    box(amber, [0.053, 0.142, 0.057], [2.191, s * 0.685, 0.537], 0.023)
    box(rear, [0.122, 0.159, 0.33], [-2.181, s * 0.684, 0.835], 0.055)
    box(amber, [0.107, 0.159, 0.082], [-2.19, s * 0.684, 1.013], 0.04)
    const spot = new T.SpotLight(0xffedd0, 0, 24, 0.307, 0.71, 2)
    spot.position.set(2.366, s * 0.697, 0.737)
    spot.target.position.set(15.46, s * 1.002, -0.62)
    spot.castShadow = true
    spot.shadow.autoUpdate = false
    spot.userData.radius = 0.074
    root.add(spot, spot.target)
    headlights.push(spot)
    for (const x of [-wheelbase / 2, wheelbase / 2]) {
      const w = parts()
      for (const [r, depth, offset, m] of [
        [radius, 0.241, 0, rubber],
        [0.239, 0.251, 0, trim],
        [0.195, 0.265, 0, dash],
        [0.115, 0.07, s * 0.117, trim],
      ] as const)
        w.add(m, new T.CylinderGeometry(r, r, depth, 36), [0, offset, 0])
      for (let i = 0; i < 8; i++) w.box(trim, [0.384, 0.025, 0.017], [0, s * 0.134, 0], 0, [0, (i * Math.PI) / 8, 0])
      const wheel = w.finish()
      wheel.position.set(x, s * 0.813, radius)
      wheels.push(wheel)
    }
  }
  box(trim, [0.11, 0.79, 0.66], [2.208, 0, 0.701], 0.053)
  box(rubber, [0.06, 0.706, 0.565], [2.238, 0, 0.7], 0.03)
  for (let i = -8; i <= 8; i++) box(trim, [0.034, 0.014, 0.533], [2.263, 0.039 * i, 0.696])
  for (const s of [-1, 1]) {
    box(trim, [0.17, 1.786, 0.129], [2.226 * s, 0, 0.358], 0.059)
    box(s > 0 ? trim : amber, [0.026, 0.448, 0.112], [2.31 * s, 0, 0.364])
  }
  const body = finish()
  body.add(...wheels)
  root.add(body)
  return {
    headlights,
    root,
    body,
    update(moment: Moment, drive?: VehiclePose) {
      const active = !!drive || (moment.traffic >= 0 && moment.traffic < 18)
      // Park at either end so the rigid slots and materials stay resident.
      const position = drive ?? profile(T.MathUtils.clamp(moment.traffic, 0, 18))
      root.position.set(position.x, position.y, position.z)
      root.rotation.set(position.roll, position.pitch, position.yaw, 'ZYX')
      for (const wheel of wheels) wheel.rotation.y = position.spin
      const beam = active && moment.headlights
      for (const lamp of headlights) lamp.intensity = beam ? 820 : 0
      front.emissiveIntensity = beam ? 17 : 0
      rear.emissiveIntensity = drive?.braking ? 9 : beam ? 4 : 0
      amber.emissiveIntensity = active ? 2.8 : 0
    },
  }
}
export type VehiclePose = ReturnType<ReturnType<typeof roadProfile>> & { braking: boolean }
export async function cityCab(city: T.Group) {
  const grid = parseGrid(await read('paving-height.json'))
  const heights = new Uint16Array(await read('paving-height.bin'))
  return makeCab(city, roadProfile(grid, heights))
}
