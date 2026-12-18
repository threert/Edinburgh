import './clock.css'
import { installClock } from './clock.ts'
import { trackCuts } from './history.ts'
import { streetShadowCount, type CityLights } from './lighting.ts'
import { printColor } from './wardrobe.ts'
import { buildScene, origin, useReferenceSky } from './scene.ts'
import { installNavigation, type Pose } from './navigation.ts'
import {
  pass,
  uv,
  uniform,
  frameGroup,
  vec3,
  vec4,
  max,
  step,
  Fn,
  attribute,
  mrt,
  output,
  velocity,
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
  before?(frame: number): void
  frameCamera?(camera: T.PerspectiveCamera, offset: typeof origin): void
  after?(
    frame: number,
    pose: Pose,
    hour: number,
    renderer: T.WebGPURenderer,
    cut: boolean,
    lights: CityLights,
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

// Share the second attachment between velocity (xy) and the dye mask (z).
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
const swatch = Fn((builder) =>
  vec4(
    cut.select(vec2(4), velocity) as T.Node<'vec2'>,
    builder.geometry.hasAttribute('rainwear') ? attribute('rainwear', 'vec2').x : 0,
    1,
  ),
)()
view.setMRT(mrt({ output, swatch }))
const mask = view.getTextureNode('swatch')
const beauty = view.getTextureNode()
const depth = view.getTextureNode('depth')
const color =
  scale < 1 ? taau(beauty, depth, mask, camera) : new MotionTRAA(beauty, depth, mask, camera)
const glow = bloom(color, 0.085, 0.2, 2.25)
const xy = uv().sub(0.5).mul(2).mul(gate)
const matte = step(max(xy.x.abs(), xy.y.abs()), 1)
const vignette = xy.dot(xy).mul(0.065).oneMinus()
const graded = color.rgb
  .add(glow.rgb)
  .max(0.0001)
  .pow(1.13)
  .mul(vec3(1.17, 1.11, 1.1))
const pipeline = new T.RenderPipeline(
  renderer,
  test?.reference ? color : printColor(vec4(graded.mul(vignette).mul(matte), 1), mask),
)
pipeline.outputColorTransform = !!test?.reference

const lighting = await buildScene(scene)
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

const { advanceWalker, pose } = await installNavigation(camera, renderer.domElement)
// On a touchscreen the line of keys becomes the touch controls (navigation.ts).
if (globalThis.matchMedia?.('(pointer: coarse)').matches) {
  const line = 'Left thumb: walk (push far to run) · Right thumb: look · Double-tap: next view'
  for (const id of ['keys', 'hint']) {
    const element = document.getElementById(id)
    if (element) element.textContent = line
  }
}
// The native smoke test and gallery captures use fixed time. Normal play uses the window clock.
const advanceClock = installClock(test?.hour)
document.title = 'EdinburghRT  |  WASD   Shift   N day/night   T preset   P play   L lights   F fly   R reset'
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
  const switched = clock.cityLights !== lighting.cityLights || shadowsChanged
  lighting.setHour(clock.hour, clock.cityLights)
  test?.frameCamera?.(camera, origin)
  cut.value = detectCut(camera, lighting.hour) || switched
  // A manual hour step can move a shadow across the street even when the
  // sun direction and energy change too little to trigger an automatic cut.
  if (cut.value) renderer.resetHybridHistory?.()
  if (color instanceof MotionTRAA) color.beginFrame(cut.value)
  renderer.toneMappingExposure = lighting.exposure
  if (test?.reference) useReferenceSky(scene)
  pipeline.render()
  test?.after?.(tick, pose(), lighting.hour, renderer, cut.value, lighting.cityLights)
  tick++
})
