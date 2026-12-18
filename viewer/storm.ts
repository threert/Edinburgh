import * as T from 'three/webgpu'
import { Fn, If, float, positionWorldDirection, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl'

// Branch a descending channel at several scales. Accumulate a narrow core
// and a soft ionised envelope in one small, reusable angular texture.
function lightningField() {
  const size = 832
  const data = new Uint8Array(2 * size * size)
  let side = 0
  let seed = 177
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function channel(x: number, y: number, width: number, power: number) {
    const r = Math.ceil(width * 14)
    const lo = Math.max(0, Math.floor(x) - r)
    const hi = Math.min(size - 1, Math.ceil(x) + r)
    for (let j = Math.max(0, Math.floor(y) - r); j <= Math.min(size - 1, Math.ceil(y) + r); j++) {
      for (let i = lo; i <= hi; i++) {
        const blend = ((i - x) ** 2 + (j - y) ** 2) / (width * width)
        const energy = 0.8 / (1 + blend) + 0.2 / (1 + blend * 0.055)
        const index = (j * size + i) * 2 + side
        data[index] = Math.max(data[index]!, Math.round(255 * power * energy))
      }
    }
  }
  function fork(x: number, y: number, length: number, angle: number, order: number) {
    let remaining = length
    let direction = angle
    while (remaining > 0) {
      const run = 3 + 12 * random()
      const branch = random() < 0.5 ? -1 : 1
      direction = 0.62 * direction + 0.38 * angle + (random() - 0.5) * 1.32
      if (order < 2 && random() < (order === 0 ? 0.23 : 0.13)) {
        fork(x, y, remaining * (0.12 + 0.36 * random()), direction + branch * (0.38 + random()), order + 1)
      }
      for (let d = 0; d < run; d += 0.8) {
        const turn = direction + (random() - 0.5) * 1.48
        x += Math.sin(turn) * 0.8
        y -= Math.cos(turn) * 0.8
        const taper = order ? Math.min(1, remaining / length * 1.8) : 1
        channel(x, y, order ? 0.64 : 1.06, (order === 0 ? 1 : order === 1 ? 0.43 : 0.23) * taper)
      }
      remaining -= run
    }
  }
  fork(size * 0.435, size * 0.93, size * 1.38, 0.11, 0)
  side = 1
  seed = 178
  fork(size * 0.435, size * 0.93, size * 1.38, 0.11, 0)
  const field = new T.DataTexture(data, size, size, T.RGFormat)
  field.magFilter = field.minFilter = T.LinearFilter
  field.needsUpdate = true
  return field
}

export function stormSky(cloud: T.Node<'vec3'>) {
  const energy = uniform(0)
  const filament = uniform(0)
  const facing = uniform(new T.Vector3(1, 0, 0))
  const light = uniform(new T.Vector3())
  // Two banks of storm clouds beyond opposite ends of the street.
  function update(power: number, background: number, west: boolean) {
    if (power > 0) {
      facing.value.set(west ? -1 : 1, 0, west ? -0.062 : -0.067).normalize()
      light.value.copy(facing.value).setY(0.18).normalize()
    }
    // The channel fades before its glow in the clouds. Three.js also
    // applies backgroundIntensity to the entire sky node.
    energy.value = power / background
    filament.value = T.MathUtils.smoothstep(power, 0.13, 0.87)
  }
  const field = texture(lightningField())
  const radiance = Fn(() => {
    const result = vec3(0).toVar()
    If(energy.greaterThan(0), () => {
      const ray = positionWorldDirection
      const ahead = ray.dot(facing)
      const right = vec3(facing.z.negate(), 0, facing.x)
      const at = vec2(ray.dot(right), ray.y).div(ahead.max(0.01).mul(0.84)).add(vec2(0.5, 0.04))
      const channels = field.sample(at).level(float(0))
      const arc = facing.x.greaterThan(0).select(channels.r, channels.g)
        .mul(smoothstep(0, 0.035, at.y)).mul(smoothstep(0.57, 0.91, at.y).oneMinus())
        .mul(smoothstep(0.8, 0.95, ahead))
      const scatter = ray.dot(light).saturate()
      const deck = cloud.g.max(0.05).pow(0.76).mul(scatter.pow(8).mul(0.155).add(0.006))
      const sheet = scatter.pow(52).mul(0.068).add(deck)
      const streak = arc.pow(2).mul(12).add(arc.mul(0.32))
      result.assign(vec3(0.26, 0.33, 1).mul(sheet)
        .add(vec3(0.69, 0.68, 1).mul(streak).mul(filament)).mul(energy))
    })
    return result
  })()
  return { radiance, source: light.value, update }
}
