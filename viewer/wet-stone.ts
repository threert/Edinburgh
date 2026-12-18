import * as T from 'three/webgpu'
import {
  Fn, If, float, mix, perspectiveDepthToViewZ, reflect, smoothstep, uniform, uv, vec2, vec3,
} from 'three/tsl'
import type { Weather } from './weather.ts'

type UV = T.Node<'vec2'>

// In the raster preview the environment map has no street in it. Intersect
// the reflected ray with the visible depth buffer over the tagged paving.
// ThreeRT keeps the native reflection, including sources outside the image.
export function wetStone(source: T.TextureNode, depth: T.TextureNode, swatch: T.TextureNode) {
  const span = uniform(new T.Vector2())
  const nearFar = uniform(new T.Vector2())
  const up = uniform(new T.Vector3())
  const wet = uniform(0)
  function update(camera: T.PerspectiveCamera, weather: Weather) {
    const height = 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    span.value.set(height * camera.aspect, -height)
    nearFar.value.set(camera.near, camera.far)
    up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse)
    wet.value = { rain: 1, mist: 0.62, gold: 0.48, cloud: 0.31, snow: 0 }[weather]
  }
  const range = (p: UV) => perspectiveDepthToViewZ(
    depth.sample(p).level(float(0)).r, nearFar.x, nearFar.y,
  ).negate()
  const sample = (p: UV) => {
    // In r187 chaining .level() clones a PassTextureNode without its
    // sample UV. Set the LOD directly on this private sample instead.
    const tap = source.sample(p)
    tap.levelNode = float(0)
    return tap.rgb
  }
  const image = Fn(() => {
    const at = uv()
    const value = sample(at).toVar()
    const eye = vec3(at.sub(0.5).mul(span), -1)
    const angle = eye.normalize().dot(up).negate()
    const material = swatch.w
    const here = range(at)
    const eligible = material.greaterThan(0.5).and(here.lessThan(100))
      .and(angle.greaterThan(-0.1)).and(wet.greaterThan(0))
    If(eligible, () => {
      const ray = reflect(eye, up)
      const end = ray.xy.div(ray.z.negate().max(0.04)).div(span).add(0.5)
      const lo = float(0).toVar()
      const hi = float(1).toVar()
      // Projected inverse depth is linear between the stone and the
      // vanishing point. Refine the crossing instead of taking world steps.
      for (let i = 0; i < 9; i++) {
        const t = lo.add(hi).mul(0.5).toVar()
        const p = mix(at, end, t)
        const front = range(p).mul(t.oneMinus()).greaterThan(here).toVar()
        lo.assign(front.select(t, lo))
        hi.assign(front.select(hi, t))
      }
      const polish = smoothstep(1.25, 1.88, material)
      const tilt = material.sub(1).clamp(-0.18, 0.18).mul(polish.oneMinus())
      const offset = vec2(0.042, 0.098).mul(tilt).mul(angle.mul(2.3).saturate().add(0.33))
      const hit = mix(at, end, lo.add(hi).mul(0.5)).add(offset)
      const border = hit.min(hit.oneMinus())
      const edge = smoothstep(0, 0.05, border.x.min(border.y))
      const valid = edge.mul(smoothstep(0.04, 0.15, lo))
        .mul(smoothstep(0.02, 0.16, ray.z.negate()))
      const blur = mix(0.0105, 0.0015, polish)
      const tap = vec2(blur.mul(0.13), blur)
      const reflected = sample(hit).mul(0.4)
        .add(sample(hit.add(tap)).mul(0.2)).add(sample(hit.sub(tap)).mul(0.2))
        .add(sample(hit.add(tap.mul(2))).mul(0.1)).add(sample(hit.sub(tap.mul(2))).mul(0.1))
      const fresnel = angle.oneMinus().pow(4).mul(0.5).add(0.125)
      const film = wet.max(polish.mul(0.85)).mul(smoothstep(17, 68, here).oneMinus()).mul(smoothstep(-0.1, 0.062, angle))
      const contribution = valid.mul(smoothstep(0.002, 0.065, angle)).mul(film).mul(fresnel).mul(polish.mul(0.3).add(0.93))
      const diffuse = value.mul(film.mul(-0.86).add(1))
      value.assign(diffuse.add(reflected.min(2.1).mul(contribution)))
    })
    return value
  })()
  return { image, update }
}
