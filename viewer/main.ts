import './clock.css'
import { installClock } from './clock.ts'
import { wetStone } from './wet-stone.ts'
import { atmosphere } from './atmosphere.ts'
import { precipitation } from './precipitation.ts'
import { startView, type Weather } from './weather.ts'
import { trackCuts } from './history.ts'
import { streetShadowCount, type CityLights } from './lighting.ts'
import { printColor } from './wardrobe.ts'
import { buildScene, origin, useReferenceSky } from './scene.ts'
import { installNavigation, type Pose } from './navigation.ts'
import {
  pass,
  pmremTexture,
  uv,
  uniform,
  frameGroup,
  vec3,
  vec4,
  max,
  step,
  smoothstep,
  Fn,
  attribute,
  mrt,
  output,
  velocity,
  normalWorld,
  mix,
  vec2,
} from 'three/tsl'
import { MotionTRAA } from './motion.ts'
import { taau } from 'three/addons/tsl/display/TAAUNode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import * as T from 'three/webgpu'

/** Optional fixed-step hooks used by the native captures and the browser smoke test. */
export interface WalkHooks {
  /** Use a common HDR background and AgX output for both native renderers. */
  reference?: boolean
  hour?: number
  weather?: Weather
  before?(frame: number): void
  frameCamera?(camera: T.PerspectiveCamera, offset: typeof origin): void
  after?(
    frame: number,
    pose: Pose,
    hour: number,
    renderer: T.WebGPURenderer,
    cut: boolean,
    lights: CityLights,
    weather: Weather,
    clearing: number,
    flash: number,
    cover: number,
  ): void
}

declare global {
  var WALK_TEST: WalkHooks | undefined
}

declare const __native: {
  sys: { renderScale?: number; upscaler?: string; denoiser?: string }
}

const test = globalThis.WALK_TEST
const renderer: T.WebGPURenderer & {
  resetHybridHistory?(): void
  getHybridShadowLimit?(): number
} = new T.WebGPURenderer()
document.body.appendChild(renderer.domElement)
await renderer.init()
renderer.toneMapping = T.AgXToneMapping
renderer.shadowMap.enabled = true
const camera = new T.PerspectiveCamera(50, 1, 0.16, 2200)
const scene = new T.Scene()

// Velocity owns xy. Raincoats use z for dye. Paving uses w for the
// native temporal response or zw for a tagged raster reflection normal.
// On cuts, put the reprojected UV outside the frame for one draw so TRAA
// does not carry the previous lighting into the new image.
const gate = uniform(new T.Vector2(1, 1))
const view = pass(scene, camera)
// This pass owns both depth and motion. Use Three's temporal upsampler for an
// explicit desktop scale and leave vendor reconstruction to the host.
const options = typeof __native === 'undefined' ? undefined : __native.sys
const reconstruct =
  (options?.upscaler && options.upscaler !== 'off') ||
  options?.denoiser === 'dlss-rr' ||
  options?.denoiser === 'metalfx-denoised'
const scale = reconstruct ? 1 : (options?.renderScale ?? 1)
if (scale < 1) view.setResolutionScale(scale)
// A lighting cut belongs to the frame. With per-object bindings, static
// batches can keep the rejection vector after a day/night switch.
const cut = uniform(false).setGroup(frameGroup)
const detectCut = trackCuts()
const falling = await precipitation(camera)
const swatch = Fn((builder) => {
  const mesh = builder.geometry
  const puddle = mesh.hasAttribute('puddle')
  const paving = puddle || mesh.hasAttribute('cobbles')
  const dye = mesh.hasAttribute('rainwear') ? attribute('rainwear', 'vec2').x : 0
  const detail = !paving ? vec2(dye, 0)
    : typeof __native !== 'undefined' ? vec2(0, falling.response)
    : normalWorld.xz.clamp(-0.22, 0.22).add(vec2(0, puddle ? 2 : 1))
  return vec4(cut.select(vec2(4), velocity) as T.Node<'vec2'>, detail)
})()
view.setMRT(mrt({ output, swatch }))
const mask = view.getTextureNode('swatch')
const beauty = view.getTextureNode()
const depth = view.getTextureNode('depth')
const color =
  scale < 1 ? taau(beauty, depth, mask, camera) : new MotionTRAA(beauty, depth, mask, camera)
const glow = bloom(color, 0.10, 0.34, 1.85)
const xy = uv().sub(0.5).mul(2).mul(gate)
const matte = step(max(xy.x.abs(), xy.y.abs()), 1)
const vignette = xy.dot(xy).mul(0.065).oneMinus()
const air = atmosphere(depth)
const reflections = typeof __native === 'undefined'
  ? wetStone(color.getTextureNode(), depth, mask) : undefined
// A wave travels several pixels during the lifetime of a history sample.
// Use the current traced reflection along its crest, leaving the rest of
// the street on the same antialiased image (also at a reduced render scale).
const street = reflections?.image ?? mix(color.rgb, beauty.rgb, mask.w.mul(0.78))
const lit = falling.overlay(air.shade(street), depth.r, glow.rgb).add(glow.rgb).max(0.0001)
const shadow = smoothstep(0.002, 0.125, lit.dot(vec3(0.2126, 0.7152, 0.0722))).oneMinus()
// Retain brick and stone detail outside the pools of warm light.
const graded = lit.pow(1.1)
  .mul(vec3(1.16, 1.10, 1.09).add(vec3(0.09, 0.22, 0.44).mul(shadow)))
  .add(vec3(0.0012, 0.0019, 0.0032))
const pipeline = new T.RenderPipeline(
  renderer,
  test?.reference ? color : printColor(vec4(graded.mul(vignette).mul(matte), 1), mask),
)
pipeline.outputColorTransform = !!test?.reference

const lighting = await buildScene(scene, test?.reference ? undefined : falling)
// The native renderer tints the light at each sky miss. In the browser,
// use the same uniform after sampling the prefiltered environment.
if (!test?.reference) {
  if (options) scene.userData.threeRTEnvironmentTint = lighting.skyTint
  else scene.environmentNode = pmremTexture(scene.environment!).mul(uniform(lighting.skyTint))
}
function size() {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.near = 0.125
  camera.far = 790
  camera.fov = 66
  camera.updateProjectionMatrix()
}
size()
window.addEventListener('resize', size)

const entry = startView(test ? '' : globalThis.location?.search)
const { advanceWalker, pose, views } = await installNavigation(camera, renderer.domElement, entry.viewpoint, entry.low)
// On a touchscreen the line of keys becomes the touch controls (navigation.ts).
if (globalThis.matchMedia?.('(pointer: coarse)').matches) {
  const line = 'Left thumb: walk (push far to run) · Right thumb: look · Double-tap: next view'
  for (const id of ['keys', 'hint']) {
    const element = document.getElementById(id)
    if (element) element.textContent = line
  }
}
// The native smoke test and gallery captures use fixed time. Normal play uses the window clock.
const first = test ? undefined : entry
const zh = (entry.language ?? globalThis.navigator?.language ?? 'en').startsWith('zh')
if (zh) {
  const tips = globalThis.matchMedia?.('(pointer: coarse)').matches
    ? '左侧滑动步行 · 右侧环顾 · 双击切换机位'
    : 'G 换场景 · V 换天气 · B 晴雨 · K 雷光 · X 积雪 · N 昼夜 · Shift+N 入夜 · L 街灯 · Z 贴地 · H 隐藏 · 1–9 机位 · WASD 行走'
  for (const id of ['keys', 'hint']) {
    const element = document.getElementById(id)
    if (element) element.textContent = tips
  }
}
let strikeId = 0
const look = new T.Vector3()
const advanceClock = installClock(
  test?.hour ?? first?.hour, test?.weather ?? first?.scene.weather, zh, views, first,
)
document.title = 'EdinburghRT  |  G scene   V weather   B rain / shine   K lightning   X snow   N day/night   Shift+N sunset   L lights   P play   Z low   H hide   1–9 view   WASD walk'
let last = 0,
  tick = 0
await renderer.setAnimationLoop(() => {
  const now = performance.now()
  const elapsed = last ? (now - last) / 1000 : 0
  last = now
  test?.before?.(tick)
  const dt = test ? 1 / 30 : T.MathUtils.clamp(elapsed, 0, 1)
  advanceWalker(Math.min(dt, 0.085))
  const clock = advanceClock(dt)
  // The native host can switch render modes without reloading this scene.
  const limit = renderer.getHybridShadowLimit?.() ?? 0
  const shadowsChanged = lighting.setShadowLimit(limit)
  if (shadowsChanged) renderer.shadowMap.enabled = limit < streetShadowCount
  const switched = clock.cityLights !== lighting.cityLights || clock.weather !== lighting.weather || shadowsChanged ||
    Math.abs(clock.clearing - lighting.air.clearing) > 0.1 ||
    (!test?.reference && Math.abs(clock.cover - falling.drifts.depth.value) > 0.1)
  const flash = clock.flash
  // Pick a cloud bank once per strike. Walking or turning during a hold
  // must leave the channel and its shadows fixed in the world.
  if (flash && strikeId !== clock.strikeId) {
    camera.getWorldDirection(look)
    strikeId = clock.strikeId
  }
  const relit = Math.abs(flash - lighting.air.flash) > 0.1
  const skyChanging = lighting.hour !== clock.hour
  lighting.setHour(clock.hour, clock.cityLights, clock.weather, clock.clearing, flash, look.x < 0)
  test?.frameCamera?.(camera, origin)
  cut.value = detectCut(camera, lighting.hour) || switched || relit
  // A manual hour step can move a shadow across the street even when the
  // sun direction and energy change too little to trigger an automatic cut.
  if (cut.value) renderer.resetHybridHistory?.()
  if (color instanceof MotionTRAA) color.beginFrame(cut.value, skyChanging)
  renderer.toneMappingExposure = lighting.exposure
  if (test?.reference) useReferenceSky(scene)
  if (!test?.reference) {
    air.update(camera, lighting.air)
    reflections?.update(camera, lighting.weather)
    const walker = pose()
    falling.drifts.tracks.update(camera.position.x, camera.position.z, walker.yaw, walker.flying, clock.cover > 0)
    falling.draw(renderer, lighting.weather, dt, lighting.air, clock.cover)
  }
  pipeline.render()
  test?.after?.(tick, pose(), lighting.hour, renderer, cut.value, lighting.cityLights, lighting.weather, lighting.air.clearing, lighting.air.flash, clock.cover)
  tick++
})
