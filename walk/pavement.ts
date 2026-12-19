import * as T from 'three/webgpu'
import {
  cameraViewMatrix,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec4,
} from 'three/tsl'
import { parseGrid, read, shelterGrid } from './assets.ts'
import type { RainField } from './rain.ts'
import type { Moment } from './relight.ts'
import { origin } from './scene.ts'
import { rainfall } from './rainfall.ts'
import { courtSamples } from './close-grade.ts'

// Measure local depressions in the paving. Symmetric differences cancel
// the slope of a whole street. Bound both scales so that a raised kerb
// cannot produce a pool as deep as the pavement.
export function retention(p: Uint16Array, stride: number, i: number, scale: number) {
  const centre = p[i]!
  if (!centre) return 0
  function bowl(d: number) {
    const k = d * stride
    return (p[i - d]! + p[i + d]! + p[i - k]! + p[i + k]!) * 0.25 - centre
  }
  const local = bowl(Math.max(1, Math.round(0.265 * scale)))
  const broad = bowl(Math.max(1, Math.round(0.675 * scale)))
  return T.MathUtils.clamp(
    0.5 + T.MathUtils.clamp(local / 12, -0.29, 0.29) + T.MathUtils.clamp(broad / 55, -0.204, 0.204),
    0,
    1,
  )
}
async function catchments(field: RainField) {
  const grid = parseGrid(await read('paving-height.json'))
  const heights = new Uint16Array(await read('paving-height.bin'))
  courtSamples(grid, 0, (i, z) => {
    heights[i] = Math.round(1000 * (z - 70))
  })
  const { width, height, scale, ox, oy } = shelterGrid
  const bytes = new Uint8Array(width * height * 2)
  const ground = new Float32Array(width * height)
  for (let y = 0; y < height; y++) {
    const row = Math.round((oy + y / scale - grid.oy) * grid.scale) * grid.width
    for (let x = 0; x < width; x++) {
      const i = row + Math.round((ox + x / scale - grid.ox) * grid.scale)
      const k = y * width + x
      ground[k] =
        70 + 0.00025 * (heights[i]! + heights[i + 1]! + heights[i + grid.width]! + heights[i + grid.width + 1]!)
      bytes[k * 2] = Math.round(255 * retention(heights, grid.width, i, grid.scale))
    }
  }
  const exposure = rainfall(width, height, scale, field.heights, ground)
  for (let k = 0; k < exposure.length; k++) bytes[k * 2 + 1] = exposure[k]!
  const basin = new T.DataTexture(bytes, width, height, T.RGFormat, T.UnsignedByteType)
  basin.magFilter = T.LinearFilter
  basin.minFilter = T.LinearMipmapLinearFilter
  basin.generateMipmaps = true
  basin.needsUpdate = true
  const xz = vec2(positionWorld.x.add(origin[0] - ox), positionWorld.z.negate().add(origin[1] - oy))
  const coords = xz.mul(scale).div(vec2(width, height))
  const edge = coords.min(coords.oneMinus())
  const mask = smoothstep(0, 0.04, edge.x.min(edge.y))
  const map = texture(basin, coords)
  return { basin: mix(0.5, map.r, mask), exposure: mix(1, map.g, mask) }
}

export async function weatherSurfaces(scene: T.Scene, field: RainField) {
  const grain = await new T.TextureLoader().loadAsync('/scene/road-n.jpg')
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.anisotropy = 8
  const wet = uniform(0)
  const u = vec2(0.8, 0.6),
    v = vec2(-0.6, 0.8)
  const tile = vec2(positionWorld.xz.dot(u), positionWorld.xz.dot(v)).mul(0.696)
  const pores = texture(grain, tile).xy.mul(2).sub(1)
  const slope = u.mul(pores.x).add(v.mul(pores.y))
  const tilt = cameraViewMatrix.mul(vec4(slope.x, 0, slope.y, 0)).xyz
  const { basin, exposure } = await catchments(field)
  const falling = wet.mul(exposure)
  const variation = texture(grain, tile.mul(0.154)).x.sub(0.5).mul(2.7).add(pores.x.mul(0.387))
  const level = basin.add(variation).clamp(0, 1)
  const flood = smoothstep(0.185, 1.23, falling.mul(0.79).add(level.mul(0.67))).mul(falling)
  // Sloping chamfers and vertical joints get damp but drain before the
  // tread. A mirror film on a subpixel bevel gives unstable pin lights.
  const standing = smoothstep(0.77, 0.965, normalWorldGeometry.y)
  const strength = flood
    .mul(-0.45)
    .add(0.757)
    .mul(smoothstep(0.65, 0.96, normalWorldGeometry.y))
  const hard = new Map<T.MeshStandardNodeMaterial, T.Color>()
  const pools = new Set<T.MeshStandardNodeMaterial>()
  scene.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const m = mesh.material
    if (!(m instanceof T.MeshStandardNodeMaterial) || !m.userData.weatherSurface) return
    if (hard.has(m) || pools.has(m)) return
    if (!m.roughnessMap) {
      pools.add(m)
      m.maskNode = falling.add(level.mul(0.58)).greaterThan(0.985)
      m.roughnessNode = mix(0.245, 0.087, flood)
      m.normalNode = field.waves.normal(true).add(tilt.mul(0.13)).normalize()
    } else {
      hard.set(m, m.color.clone())
      const grainR = texture(m.roughnessMap).g
      const dry = grainR.mul(0.965).max(0.493)
      const soaked = grainR.mul(0.246).add(0.038)
      const joint = grainR.mul(0.21).add(0.675)
      m.roughnessNode = mix(joint, mix(dry, soaked, flood), standing)
      if (m.map) m.colorNode = texture(m.map).rgb.mul(uniform(m.color)).mul(flood.mul(-0.428).add(1))
      m.normalNode = field.waves.normal(false).add(tilt.mul(strength)).normalize()
    }
  })
  return (s: Moment) => {
    wet.value = s.wet
    for (const [surface, albedo] of hard) {
      surface.color.copy(albedo)
      surface.normalScale.setScalar(T.MathUtils.lerp(0.726, 0.364, s.wet))
      surface.roughness = T.MathUtils.lerp(0.951, 0.49, s.wet)
      surface.metalness = 0
    }
    for (const water of pools) water.normalScale.setScalar(T.MathUtils.lerp(0.19, 0.084, s.wet))
  }
}
