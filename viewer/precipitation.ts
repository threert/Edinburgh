import * as T from 'three/webgpu'
import {
  Fn, If, Discard, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix,
  float, mix, perspectiveDepthToViewZ, positionLocal, smoothstep, texture, uniform,
  uv, varying, vec2, vec3, vec4,
} from 'three/tsl'
import { read, shelterGrid } from './assets.ts'
import { origin } from './scene.ts'
import { snowCover } from './snow.ts'
import { ripples } from './ripples.ts'
import type { Weather } from './weather.ts'
import { lanternCount, type createLighting } from './lighting.ts'

type Air = ReturnType<typeof createLighting>['air']

// Stable positions in a repeating box in world space. Translating or turning
// the camera never drags the weather along with the lens.
function seeds(count: number) {
  let state = 317
  const data = new Float32Array(count * 4)
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    data[i] = state / 4294967296
  }
  return new T.InstancedBufferAttribute(data, 4)
}

export async function precipitation(camera: T.PerspectiveCamera) {
  const { width: columns, height: rows, scale, ox, oy } = shelterGrid
  const heights = new Uint16Array(await read('shelter.bin'))
  if (heights.length !== columns * rows) throw Error('Invalid shelter map')
  const roof = new T.DataTexture(heights, columns, rows, T.RedFormat, T.HalfFloatType)
  roof.needsUpdate = true
  const time = uniform(0)
  const snow = uniform(0)
  const flash = uniform(0)
  const active = uniform(0)
  const clearing = uniform(0)
  const sunlight = uniform(new T.Color(0))
  const sun = uniform(new T.Vector3())
  const lamps = Array.from({ length: lanternCount }, () => uniform(new T.Vector3()))
  const gain = uniform(0)
  const clip = uniform(new T.Vector2(0.125, 790))
  const plane = new T.PlaneGeometry(2, 2)
  const geometry = new T.InstancedBufferGeometry()
  geometry.setIndex(plane.index)
  geometry.setAttribute('position', plane.getAttribute('position'))
  geometry.setAttribute('uv', plane.getAttribute('uv'))
  geometry.setAttribute('seed', seeds(16500))
  const material = new T.MeshBasicNodeMaterial()
  const seed = attribute('seed', 'vec4')
  const radius = seed.w
  const box = vec3(32, 22, 32)
  const phase = seed.x.mul(74).add(seed.z.mul(163))
  const wave = time.mul(radius.add(0.7)).add(phase)
  const rain = vec3(1.55, radius.mul(-3.1).sub(7.2), 0.8).mul(time)
  const drift = vec3(0.42, radius.mul(-0.66).sub(0.49), 0.14)
    .mul(time)
    .add(vec3(wave.sin(), 0, wave.mul(0.7).cos()).mul(0.32))
  const offset = mix(rain, drift, snow).sub(cameraPosition)
  const world = seed.xyz.add(offset.div(box)).fract().sub(0.5).mul(box).add(cameraPosition)
  // Undo the city's Z-up to Y-up transform. Unlike screen depth this also
  // tests the unseen roof while the camera itself is under an arch.
  function ceilingAt(world: T.Node<'vec3'>) {
    const grid = vec2(world.x.add(origin[0] - ox), world.z.negate().add(origin[1] - oy))
      .mul(vec2(scale / columns, scale / rows))
    const edge = grid.min(grid.oneMinus())
    return edge.x.min(edge.y).greaterThanEqual(0).select(texture(roof, grid).level(float(0)).r, float(0))
  }
  const water = ripples(ceilingAt)
  const drifts = snowCover(ceilingAt)
  const sheltered = world.y.add(origin[2]).lessThan(ceilingAt(world))
  const center = cameraViewMatrix.mul(vec4(world, 1))
  const depth = center.z.negate()
  const d = varying(depth)
  const strength = varying(radius)
  // Fade each moving drop on its own schedule. The seed stays fixed as
  // the eye moves and as the player scrubs back and forth in the shower.
  const coverage = varying(smoothstep(seed.y.mul(0.8), seed.y.mul(0.8).add(0.2), clearing).oneMinus())
  const glint = varying(world.sub(cameraPosition).normalize().dot(sun).saturate().pow(28))
  // Light the drop at its centre in world space. The blue channel carries
  // this energy to the resolve so the light stays on the moving particle
  // even when the lantern itself is behind or outside the camera.
  const warm = varying(lamps.reduce<T.Node<'float'>>((energy, lamp) => {
    const delta = lamp.sub(world)
    const r2 = delta.dot(delta)
    const pool = smoothstep(5, 42, r2).oneMinus().div(r2.add(0.75))
    return energy.add(pool)
  }, float(0)).mul(gain))
  const width = depth.mul(0.00125).max(0.003)
  // Streaks follow projected gravity. Flakes instead fall in a crosswind.
  const streak = cameraViewMatrix.mul(vec4(-0.019, 0.09, -0.009, 0)).xyz
  const rainOffset = vec3(positionLocal.x.mul(width), 0, 0)
    .add(streak.mul(positionLocal.y).mul(radius.mul(0.8).add(0.72)))
  // A few flakes near the lens spread into soft out-of-focus disks.
  const blur = smoothstep(0.87, 1, radius).mul(smoothstep(1.3, 4.6, depth).oneMinus())
  const size = width.add(radius.mul(0.014).add(0.006)).add(blur.mul(0.039))
  const opacity = varying(blur.mul(snow).mul(-0.81).add(1))
  const snowOffset = vec3(positionLocal.xy.mul(size), 0)
  const sprite = cameraProjectionMatrix.mul(
    center.add(vec4(mix(rainOffset, snowOffset, snow), 0)),
  )
  material.vertexNode = sheltered.select(vec4(2, 2, 2, 1), sprite)
  material.fragmentNode = Fn(() => {
    const delta = uv().mul(2).sub(1)
    const r2 = delta.dot(delta)
    If(r2.greaterThan(1), () => { Discard() })
    const fade = smoothstep(0.6, 2.4, d).mul(smoothstep(8, 16, d).oneMinus())
    const profile = r2.oneMinus().pow(mix(1.8, 2.2, snow))
    return vec4(profile.mul(fade).mul(opacity).mul(strength.mul(0.65).add(0.35)).mul(coverage), d, warm, glint)
  })()
  // This separate mesh never enters the city's acceleration structure or
  // temporal history. Its nearest drop writes coverage and view-space depth.
  const particles = new T.Mesh(geometry, material)
  particles.frustumCulled = false
  const target = new T.RenderTarget(1, 1, {
    type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter,
  })
  target.texture.name = 'Precipitation'
  const drops = texture(target.texture, uv())

  function draw(renderer: T.WebGPURenderer, weather: Weather, dt: number, air: Air, cover: number) {
    active.value = (weather === 'rain' && air.clearing < 1) || weather === 'snow' ? 1 : 0
    clearing.value = T.MathUtils.smoothstep(air.clearing, 0.12, 1)
    time.value += dt * active.value
    drifts.depth.value = cover
    water.update(time.value, weather === 'rain' ? 1 - clearing.value : 0)
    if (!active.value) return
    flash.value = air.flash
    sunlight.value.copy(air.sunRadiance)
    sun.value.copy(air.sunDirection)
    snow.value = weather === 'snow' ? 1 : 0
    gain.value = air.lampRadiance
    if (gain.value) {
      for (const [i, location] of air.locations.entries()) lamps[i]!.value.copy(location)
    }
    clip.value.set(camera.near, camera.far)
    geometry.instanceCount = snow.value ? 8500 : 16500
    target.setSize(innerWidth, innerHeight)
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(particles, camera)
    renderer.setRenderTarget(previous)
  }

  function overlay(beauty: T.Node<'vec3'>, depth: T.Node<'float'>, halation: T.Node<'vec3'>) {
    const viewDepth = perspectiveDepthToViewZ(depth, clip.x, clip.y).negate()
    const amount = drops.r.mul(active).mul(smoothstep(0, 0.25, viewDepth.sub(drops.g)))
    const tint = vec3(0.62, 0.78, 1).add(halation.min(3).mul(0.34))
    const light = tint.mul(mix(float(0.059), float(0.52), snow).add(flash.mul(0.15)))
    const amber = vec3(1, 0.46, 0.13).mul(drops.b).mul(mix(float(0.87), float(2.8), snow))
    return beauty.add(light.add(amber).add(sunlight.mul(drops.a).mul(0.88)).mul(amount))
  }
  return { draw, overlay, drifts, normal: water.normal, response: water.response }
}
