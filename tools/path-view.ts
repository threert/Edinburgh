import * as T from 'three/webgpu'

// At a fixed physical time, bake the HDR sky's linear colour multiplier
// into its own image. The PT host has no TSL background node.
export function prepareSky(scene: T.Scene) {
  scene.backgroundNode = null
  scene.background = scene.environment
  scene.fog = null
  const texture = scene.environment as T.DataTexture
  const data = texture.image.data as unknown as Uint16Array
  const { width, height } = texture.image
  const tint = scene.userData.threeRTEnvironmentTint as T.Color
  const profile = scene.userData.threeRTEnvironmentGradient as {
    direction: T.Vector3
    forward: T.Color
    horizon: T.Color
    exponent: number
    falloff: number
  }
  const { direction, forward, horizon, exponent, falloff } = profile
  const cos = new Float32Array(width),
    sin = new Float32Array(width)
  for (let x = 0; x < width; x++) {
    const longitude = ((x + 0.5) / width - 0.5) * Math.PI * 2
    cos[x] = Math.cos(longitude)
    sin[x] = Math.sin(longitude)
  }
  const lookup = new Float32Array(65536)
  for (let i = 0; i < 0x7c00; i++) lookup[i] = T.DataUtils.fromHalfFloat(i)
  const band = new T.Color()
  for (let y = 0; y < height; y++) {
    const angle = ((y + 0.5) / height - 0.5) * Math.PI
    const r = Math.cos(angle),
      h = Math.sin(angle)
    band.copy(tint).lerp(horizon, Math.exp(-Math.abs(h) * falloff))
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x)
      const align = direction.y * h + r * (cos[x]! * direction.x + sin[x]! * direction.z)
      const w = Math.pow(Math.min(1, Math.max(0, align)), exponent)
      data[i] = T.DataUtils.toHalfFloat(lookup[data[i]!]! * (band.r + w * forward.r))
      data[i + 1] = T.DataUtils.toHalfFloat(lookup[data[i + 1]!]! * (band.g + w * forward.g))
      data[i + 2] = T.DataUtils.toHalfFloat(lookup[data[i + 2]!]! * (band.b + w * forward.b))
    }
  }
  texture.needsUpdate = true
}
