import * as T from 'three/webgpu'
import { parts, type VehiclePose } from './cab.ts'
import { seatedDriver, type Citizen } from './citizen.ts'

export async function driver(role: Citizen) {
  const root = new T.Group()
  const { add, rod, finish } = parts()
  const dark = new T.MeshStandardMaterial({ color: 0x1e1713, roughness: 0.556 })
  add(dark, new T.TorusGeometry(0.176, 0.017, 6, 21), [0.384, 0, 1.319], [0, 1.025, 0])
  rod(dark, [0.392, 0, 1.314], [0.546, 0, 1.154], 0.039)
  for (const s of [-1, 1]) rod(dark, [0.379, 0.17 * s, 1.317], [0.391, 0, 1.301], 0.022)
  root.add(finish(), await seatedDriver(role))
  root.position.set(0.163, -0.393, -0.087)
  return root
}

export async function deliveryVan() {
  const finish = (color: number, roughness: number, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const body = finish(0x9eb7ae, 0.255, 0.243),
    belt = finish(0x174d46, 0.282, 0.325),
    trim = finish(0xbfbeb2, 0.284, 0.83)
  const rubber = finish(0x141618, 0.617),
    dash = finish(0x333c43, 0.51),
    gold = finish(0xd1ae66, 0.284, 0.585)
  const glass = new T.MeshStandardMaterial({
    color: 0x213d44,
    metalness: 0.136,
    roughness: 0.12,
    transparent: true,
    opacity: 0.482,
    depthWrite: false,
    side: T.DoubleSide,
  })
  glass.userData.threeRTThinReflection = true
  const front = finish(0xe1e6db, 0.203),
    back = finish(0xb5160c, 0.194),
    amber = finish(0xf79c1b, 0.214)
  front.emissive.set(0xffe7cf)
  back.emissive.set(0xf92717)
  const box = parts()
  const root = new T.Group()
  box.box(rubber, [4.62, 1.72, 0.257], [0, 0, 0.344], 0.126)
  box.box(belt, [4.67, 1.863, 0.746], [-0.01, 0, 0.748], 0.196)
  box.box(body, [3.091, 1.827, 1.312], [-0.788, 0, 1.405], 0.154)
  box.box(body, [3.65, 1.846, 0.262], [-0.507, 0, 1.914], 0.113)
  box.box(body, [1.616, 1.853, 0.26], [1.303, 0, 1.045], 0.116, [0, 0.133, 0])
  box.box(belt, [4.412, 1.876, 0.211], [-0.043, 0, 0.914], 0.036)
  box.box(dash, [0.58, 1.572, 0.216], [1.469, 0, 1.153], 0.067)
  box.box(glass, [0.032, 1.581, 0.992], [1.517, 0, 1.51], 0, [0, -0.548, 0])
  box.box(rubber, [0.042, 1.215, 0.553], [2.334, 0, 0.742], 0.017)
  for (let j = 0; j < 6; j++) box.box(dash, [0.038, 1.164, 0.025], [2.361, 0, 0.557 + j * 0.077])
  box.box(gold, [0.05, 0.23, 0.076], [2.392, 0, 0.783], 0.021)
  const wheels: T.Group[] = [],
    beams: T.SpotLight[] = []
  for (const s of [-1, 1]) {
    box.rod(body, [1.83, s * 0.821, 1.046], [1.218, s * 0.813, 1.969], 0.065)
    box.rod(rubber, [1.697, s * 0.752, 1.181], [1.682, s * 0.035, 1.205], 0.012)
    box.box(glass, [0.715, 0.024, 0.685], [0.96, s * 0.833, 1.504], 0, [s * 0.09, 0, 0])
    box.box(body, [0.119, 0.112, 0.8], [0.612, s * 0.854, 1.53], 0.028)
    box.box(rubber, [0.088, 0.126, 0.888], [0.701, s * 0.852, 1.539], 0.024)
    box.box(body, [1.084, 0.046, 0.206], [1.177, s * 0.9, 1.126], 0.028)
    box.box(trim, [4.23, 0.022, 0.022], [-0.114, s * 0.94, 1.014], 0.008)
    box.box(dash, [0.23, 0.06, 0.059], [0.808, s * 0.94, 1.071], 0.018)
    box.rod(rubber, [1.455, s * 0.858, 1.22], [1.395, s * 1.077, 1.37], 0.018)
    box.box(rubber, [0.121, 0.126, 0.237], [1.39, s * 1.073, 1.429], 0.046)
    box.box(trim, [0.021, 0.108, 0.183], [1.324, s * 1.073, 1.44], 0.009)
    box.box(belt, [2.227, 0.02, 0.633], [-0.799, 0.917 * s, 1.488], 0.01)
    for (const z of [1.199, 1.771]) box.box(gold, [2.174, 0.016, 0.015], [-0.803, 0.931 * s, z])
    // Painted delivery crest, three ears of barley.
    for (const d of [-1, 0, 1]) {
      const x = -0.839 + d * 0.16
      box.rod(gold, [x, 0.939 * s, 1.303], [x + d * 0.058, 0.939 * s, 1.64], 0.011)
      for (let k = 0; k < 4; k++)
        for (const r of [-1, 1]) {
          const x0 = x + d * (0.036 + k * 0.008)
          box.rod(gold, [x0, 0.939 * s, 1.433 + k * 0.055], [x0 + 0.052 * r, 0.939 * s, 1.475 + k * 0.055], 0.014)
        }
    }
    box.box(belt, [0.042, 0.734, 0.924], [-2.329, s * 0.391, 1.459], 0.017)
    box.box(glass, [0.043, 0.654, 0.546], [-2.355, s * 0.394, 1.557], 0.019)
    box.box(back, [0.093, 0.127, 0.413], [-2.314, s * 0.838, 0.852], 0.046)
    box.box(amber, [0.104, 0.131, 0.129], [-2.32, s * 0.838, 1.046], 0.026)
    box.box(front, [0.091, 0.25, 0.2], [2.306, s * 0.758, 0.836], 0.049)
    box.box(amber, [0.079, 0.113, 0.094], [2.291, s * 0.817, 0.651], 0.029)
    box.box(rubber, [0.162, 1.87, 0.169], [2.313 * s, 0, 0.407], 0.043)
    box.box(s > 0 ? trim : amber, [0.024, 0.451, 0.117], [2.403 * s, 0, 0.413], 0.008)
    for (const x of [-1.505, 1.505]) {
      const wheel = parts()
      for (const [r, width, m] of [
        [0.35, 0.217, rubber],
        [0.224, 0.238, trim],
        [0.165, 0.25, dash],
        [0.092, 0.267, trim],
      ] as const)
        wheel.add(m, new T.CylinderGeometry(r, r, width, 28), [0, 0, 0])
      for (let j = 0; j < 6; j++)
        wheel.box(trim, [0.372, 0.026, 0.032], [0, 0.122 * s, 0], 0, [0, (j * Math.PI) / 6, 0])
      const hub = wheel.finish()
      hub.position.set(x, 0.872 * s, 0.35)
      wheels.push(hub)
      root.add(hub)
    }
    const spot = new T.SpotLight(0xffebd7, 0, 22, 0.306, 0.697, 2)
    spot.position.set(2.4, s * 0.761, 0.839)
    spot.target.position.set(15.25, s * 0.98, -0.54)
    spot.castShadow = true
    spot.shadow.autoUpdate = false
    spot.userData.radius = 0.089
    beams.push(spot)
    root.add(spot, spot.target)
  }
  const operator = await driver('teacher')
  operator.position.set(0.847, -0.409, 0.036)
  root.add(box.finish(), operator)
  return {
    root,
    update(pose: VehiclePose, lights: boolean) {
      root.position.set(pose.x, pose.y, pose.z)
      root.rotation.set(pose.roll, pose.pitch, pose.yaw, 'ZYX')
      for (const wheel of wheels) wheel.rotation.y = pose.spin
      for (const spot of beams) spot.intensity = lights ? 630 : 0
      front.emissiveIntensity = lights ? 13 : 0
      back.emissiveIntensity = pose.braking ? 8 : lights ? 3 : 0
    },
  }
}
