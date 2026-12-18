import * as T from 'three/webgpu'
import { Fn, If, float, mix, perspectiveDepthToViewZ, smoothstep, step, uniform, uv, vec2, vec3 } from 'three/tsl'
import { lanternCount, type createLighting } from './lighting.ts'

type Air = ReturnType<typeof createLighting>['air']

// The full-resolution resolve already owns the scene depth. Look up the
// visibility of the light sources there, including in the raster preview.
export function atmosphere(depth: T.TextureNode) {
  const sun = uniform(new T.Vector2())
  const color = uniform(new T.Color(0))
  const lamps = Array.from({ length: lanternCount }, () => uniform(new T.Vector4()))
  const gain = uniform(0)
  const aspect = uniform(1)
  const nearFar = uniform(new T.Vector2())
  const projected = new T.Vector3()
  function update(camera: T.PerspectiveCamera, air: Air) {
    camera.updateMatrixWorld()
    nearFar.value.set(camera.near, camera.far)
    aspect.value = camera.aspect
    color.value.setScalar(0)
    projected.copy(air.sunDirection).transformDirection(camera.matrixWorldInverse)
    if (projected.z < -0.01) {
      projected.applyMatrix4(camera.projectionMatrix)
      const edge = Math.max(Math.abs(projected.x), Math.abs(projected.y))
      const fade = 1 - T.MathUtils.smoothstep(edge, 0.9, 1.08)
      color.value.copy(air.sunRadiance).multiplyScalar(fade)
      sun.value.set(projected.x * 0.5 + 0.5, 0.5 - projected.y * 0.5)
    }
    gain.value = air.lampRadiance
    if (!gain.value) return
    for (const [i, point] of air.locations.entries()) {
      const lamp = lamps[i]!.value
      projected.copy(point).applyMatrix4(camera.matrixWorldInverse)
      const distance = -projected.z
      lamp.set(0, 0, 1, 0)
      if (distance < 0.18 || distance > 80) continue
      projected.applyMatrix4(camera.projectionMatrix)
      const edge = Math.max(Math.abs(projected.x), Math.abs(projected.y))
      if (edge >= 1) continue
      const energy = (1 - T.MathUtils.smoothstep(edge, 0.92, 1)) * (1 - T.MathUtils.smoothstep(distance, 38, 80))
      lamp.set(0.5 + projected.x * 0.5, 0.5 - projected.y * 0.5, distance, energy)
    }
  }
  function shade(source: T.Node<'vec3'>) {
    const scale = vec2(aspect, 1)
    const at = uv()
    const sample = (xy: T.Node<'vec2'>) => depth.sample(xy).level(float(0)).r
    const distance = (z: T.Node<'float'>) => perspectiveDepthToViewZ(z, nearFar.x, nearFar.y).negate()
    return Fn(() => {
      const output = source.toVar()
      If(color.r.greaterThan(0), () => {
        const delta = at.sub(sun).mul(scale)
        const radius = delta.length()
        // Single scattering along the projection of the sun. The nearer
        // samples preserve silhouettes and the far taps soften the shafts.
        const sky = float(0).toVar()
        for (let i = 0; i < 16; i++) {
          const p = mix(at, sun, (i + 0.5) / 16)
          sky.addAssign(step(0.999998, sample(p)).mul((16 - i) / 136))
        }
        // Let light through gaps between leaves without dropping the
        // whole flare on a single jittered depth sample.
        const visible = step(0.999998, sample(sun)).mul(0.2).toVar()
        for (const offset of [vec2(1, 0), vec2(-1, 0), vec2(0, 1), vec2(0, -1)]) {
          const aperture = sun.add(offset.mul(0.0045).div(scale))
          visible.addAssign(step(0.999998, sample(aperture)).mul(0.2))
        }
        const ray = sky.mul(radius.mul(-5.2).exp()).mul(0.29)
        const halo = radius.mul(-10).exp().mul(0.45)
          .add(radius.mul(-55).exp().mul(2.2))
        output.addAssign(color.mul(ray.add(halo.mul(visible))))
      })
      If(gain.greaterThan(0), () => {
        const scatter = float(0).toVar()
        const here = distance(depth.r)
        for (const lamp of lamps) {
          // Project a finite glow around each physical lantern. Discard its
          // halo behind masonry and fade it against nearer silhouettes.
          const inFront = smoothstep(-0.85, -0.24, distance(sample(lamp.xy)).sub(lamp.z))
          const falloff = at.sub(lamp.xy).mul(scale).length().mul(lamp.z)
          const profile = falloff.mul(-2.3).exp().mul(0.23)
            .add(falloff.mul(-0.65).exp().mul(0.022))
          const lit = smoothstep(-2.4, -0.22, here.sub(lamp.z))
          scatter.addAssign(profile.mul(lamp.w).mul(inFront).mul(lit))
        }
        output.addAssign(vec3(1, 0.48, 0.17).mul(scatter).mul(gain))
      })
      return output
    })()
  }
  return { update, shade }
}
