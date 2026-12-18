import * as T from 'three/webgpu'
import { float, frameGroup, positionWorld, smoothstep, texture, uniform } from 'three/tsl'

const density = 64
const span = 12
const width = density * span
const half = span / 2
type Step = { x: number; z: number; dx: number; dz: number; side: number }

// Stamp the toe, arch and heel into the same field, even where two steps
// overlap. The field also carries slopes for the compacted edges of the snow.
function stamp(bytes: Uint8Array, step: Step, centre: T.Vector2) {
  const { x, z, dx, dz, side } = step
  const u = (x - centre.x + half) * density - 0.5
  const v = (z - centre.y + half) * density - 0.5
  const radius = Math.ceil(0.23 * density)
  for (let j = Math.max(0, Math.floor(v - radius)); j <= Math.min(width - 1, v + radius); j++) {
    for (let i = Math.max(0, Math.floor(u - radius)); i <= Math.min(width - 1, u + radius); i++) {
      const across = ((j - v) * dx - (i - u) * dz) / density
      const along = ((i - u) * dx + (j - v) * dz) / density
      const toe = (across / 0.068) ** 2 + ((along - 0.057) / 0.104) ** 2
      const heel = (across / 0.054) ** 2 + ((along + 0.116) / 0.053) ** 2
      const bridge = ((across - side * 0.023) / 0.028) ** 2 + ((along + 0.051) / 0.072) ** 2
      const r = Math.min(toe, heel, bridge)
      const k = 4 * (j * width + i)
      if (r > 2) continue
      const sink = 1 - T.MathUtils.smoothstep(r, 0.54, 1.19)
      const rim = T.MathUtils.smoothstep(r, 0.53, 1.09) * (1 - T.MathUtils.smoothstep(r, 1.09, 1.76))
      if (sink * 255 < bytes[k]! || (!sink && rim * 255 < bytes[k + 1]!)) continue
      // Pack the direction down into the print. The rim masks the tilt,
      // so an unpainted texel (all zeros) leaves the normal unchanged.
      const lateral = r === bridge ? across - side * 0.023 : across
      const forward = r === toe ? (along - 0.057) * 0.43 : r === heel ? along + 0.116 : (along + 0.051) * 0.15
      const scale = 127 / Math.max(0.01, Math.hypot(forward, lateral))
      const tread = r === toe && Math.cos((along - 0.4 * Math.abs(across)) * 162) > 0.46
      bytes[k] = Math.round(sink * (tread ? 192 : 255))
      bytes[k + 1] = Math.round(255 * rim)
      bytes[k + 2] = Math.round(128 - scale * (forward * dx - lateral * dz))
      bytes[k + 3] = Math.round(128 - scale * (forward * dz + lateral * dx))
    }
  }
}

// Keep a short history in world space. Re-centre on whole texels so old
// footprints stay in place. No uploads while looking around or standing still.
export function footsteps() {
  const bytes = new Uint8Array(width * width * 4)
  const map = new T.DataTexture(bytes, width, width)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const centre = uniform(new T.Vector2()).setGroup(frameGroup)
  const history: Step[] = []
  const last = new T.Vector2()
  let walking = false
  let spacing = 0.34
  let side = 1
  function paint(x: number, z: number) {
    centre.value.set(Math.round(x * density) / density, Math.round(z * density) / density)
    bytes.fill(0)
    for (const step of history) stamp(bytes, step, centre.value)
    map.needsUpdate = true
  }
  function update(x: number, z: number, yaw: number, flying: boolean, snowy: boolean) {
    if (!snowy && history.length) {
      history.length = 0
      side = 1
      paint(x, z)
    }
    const dx = x - last.x
    const dz = z - last.y
    const travel = Math.hypot(dx, dz)
    if (!walking || flying || !snowy || travel > 0.75) {
      walking = snowy && !flying
      spacing = 0.34
      if (history.length && walking) paint(x, z)
    } else if (travel > 0) {
      spacing -= travel
      if (spacing <= 0) {
        const fx = Math.cos(yaw)
        const fz = -Math.sin(yaw)
        const angle = yaw - side * 0.09
        history.push({
          x: x + spacing * dx / travel - side * fz * 0.105,
          z: z + spacing * dz / travel + side * fx * 0.105,
          dx: Math.cos(angle), dz: -Math.sin(angle), side,
        })
        if (history.length > 112) history.shift()
        paint(x, z)
        side *= -1
        spacing += 0.64
      }
    }
    last.set(x, z)
  }

  const point = positionWorld.xz.sub(centre)
  const local = point.mul(1 / span).add(0.5)
  const influence = smoothstep(half - 0.9, half, point.abs().x.max(point.abs().y)).oneMinus()
  const imprint = texture(map).sample(local).level(float(0))
  return {
    sink: imprint.r.mul(influence),
    rim: imprint.g.mul(influence),
    slope: imprint.ba.sub(128 / 255).mul(imprint.g).mul(influence),
    update,
    get count() { return history.length },
  }
}
