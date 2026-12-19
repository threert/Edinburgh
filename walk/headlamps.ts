import * as T from 'three/webgpu'
import type { parts } from './cab.ts'

type Coachwork = ReturnType<typeof parts>
type Material = T.MeshStandardMaterial

// Separate the finite light, the projector aperture and the reflector.
// Units are metres in the chassis frame, +X travels forward.
export function dippedPair(root: T.Group, shell: Coachwork, chrome: Material, rubber: Material, van: boolean) {
  const bulb = new T.MeshStandardMaterial({
    color: 0x888580,
    roughness: 0.21,
    metalness: 0.438,
    emissive: van ? 0xfff1da : 0xffddb1,
  })
  const reflector = new T.MeshStandardMaterial({
    color: 0x999da0,
    roughness: 0.176,
    metalness: 0.872,
    emissive: van ? 0xe0edff : 0xffedd0,
  })
  const lens = new T.MeshStandardMaterial({
    color: 0xf2f7ff,
    transparent: true,
    opacity: 0.118,
    metalness: 1,
    roughness: 0.068,
    depthWrite: false,
  })
  lens.userData.threeRTThinReflection = true
  const lights: T.SpotLight[] = []
  const x = van ? 2.368 : 2.239,
    y = van ? 0.756 : 0.697,
    z = van ? 0.833 : 0.735
  const r = van ? 0.097 : 0.131
  for (const side of [-1, 1]) {
    const v = side * y
    function round(m: Material, radius: number, offset: number, w: number) {
      shell.add(m, new T.CylinderGeometry(radius, radius, w, 28), [x + offset, v, z], [0, 0, -Math.PI / 2])
    }
    if (van) {
      shell.box(chrome, [0.083, 0.309, 0.233], [x - 0.059, v, z], 0.047)
      shell.box(rubber, [0.046, 0.284, 0.212], [x - 0.034, v, z], 0.033)
      shell.box(reflector, [0.021, 0.031, 0.126], [x - 0.005, v + side * 0.116, z], 0.009)
    } else {
      round(chrome, 0.151, -0.057, 0.063)
      round(rubber, 0.137, -0.024, 0.043)
    }
    round(rubber, r, -0.013, 0.031)
    // Recessed polished bowl, retaining ring, convex lens and striations.
    shell.add(
      reflector,
      new T.CylinderGeometry(r * 0.887, r * 0.283, 0.022, 28, 1, true),
      [x + 0.011, v, z],
      [0, 0, -Math.PI / 2],
    )
    shell.add(chrome, new T.TorusGeometry(r * 0.947, 0.007, 6, 28), [x + 0.021, v, z], [0, Math.PI / 2, 0])
    round(bulb, r * 0.39, 0.009, 0.021)
    for (let j = -3; j <= 3; j++) {
      const u = j * r * 0.221,
        h = Math.sqrt((r * 0.832) ** 2 - u * u)
      shell.rod(chrome, [x + 0.024, v + u, z - h], [x + 0.024, v + u, z + h], 0.00178)
    }
    const dome = new T.SphereGeometry(0.923 * r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    dome.scale(1, 0.21, 1)
    shell.add(lens, dome, [x + 0.025, v, z], [0, 0, -Math.PI / 2])
    // Soft, dipped beams originate outside the glazing. The curb-side
    // lamp reaches slightly wider. Both targets rotate with the chassis.
    const aim = side > 0 ? 0.057 : -0.024
    const light = new T.SpotLight(bulb.emissive, 0, van ? 23 : 26, side > 0 ? 0.223 : 0.184, 0.81, 2)
    light.position.set(x + 0.081, v, z)
    light.target.position.set(x + 14, v + aim * 14, z - 1.598)
    light.shadow.autoUpdate = false
    light.castShadow = true
    light.userData.radius = r * 0.498
    root.add(light, light.target)
    lights.push(light)
  }
  return {
    lights,
    power(on: boolean) {
      for (const light of lights) light.intensity = on ? (van ? 226 : 283) : 0
      reflector.emissiveIntensity = on ? 3.77 : 0
      bulb.emissiveIntensity = on ? 29.7 : 0
    },
  }
}

// Letterforms for the two fictitious registration plates.
const glyphs: Record<string, number[]> = {
  A: [2, 5, 7, 5, 5],
  B: [6, 5, 6, 5, 6],
  D: [6, 5, 5, 5, 6],
  E: [7, 4, 6, 4, 7],
  F: [7, 4, 6, 4, 4],
  G: [7, 4, 5, 5, 7],
  H: [5, 5, 7, 5, 5],
  K: [5, 5, 6, 5, 5],
  L: [4, 4, 4, 4, 7],
  N: [5, 7, 7, 5, 5],
  R: [6, 5, 6, 5, 5],
  S: [7, 4, 7, 1, 7],
  T: [7, 2, 2, 2, 2],
  W: [5, 5, 7, 7, 5],
  X: [5, 5, 2, 5, 5],
  Y: [5, 5, 2, 2, 2],
  '1': [2, 6, 2, 2, 7],
  '2': [7, 1, 7, 4, 7],
  '4': [5, 5, 7, 1, 1],
  '6': [7, 4, 7, 5, 7],
  '7': [7, 1, 2, 2, 2],
}
export function plates(coach: Coachwork, dark: Material, x: number, z: number, text: string) {
  const pale = new T.MeshStandardMaterial({ color: 0xe4e5d8, roughness: 0.382 })
  const yellow = new T.MeshStandardMaterial({ color: 0xdeb346, roughness: 0.377 })
  for (const s of [-1, 1]) {
    coach.box(dark, [0.033, 0.509, 0.13], [s * x, 0, z], 0.014)
    coach.box(s > 0 ? pale : yellow, [0.016, 0.486, 0.112], [s * (x + 0.021), 0, z], 0.007)
    for (const [i, letter] of Array.from(text).entries()) {
      const rows = glyphs[letter]!
      const v = (i - 3) * 0.061 + (i >= 4 ? 0.013 : -0.01)
      for (let k = 0; k < 5; k++)
        for (let j = 0; j < 3; j++)
          if (rows[k]! & (4 >> j)) {
            coach.box(dark, [0.002, 0.0134, 0.0141], [s * (x + 0.0295), s * (v + (j - 1) * 0.013), z + (2 - k) * 0.014])
          }
    }
  }
}
