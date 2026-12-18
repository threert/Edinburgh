import * as T from 'three/webgpu'
import { buildScene, origin, useReferenceSky } from '../viewer/scene.ts'
import type { CityLights } from '../viewer/lighting.ts'
import { frame, type View } from './views.ts'

// Supplied by the SDK checkout when the comparison script bundles this file.
// Both sides use the same scene, lens, world-space pose, exposure and AgX.
interface PathRenderer {
  setSize(width: number, height: number): void
  toneMapping: number
  toneMappingExposure: number
  render(scene: T.Scene, camera: T.Camera): void
  setAnimationLoop(render: () => void): void
  info: { render: { triangles: number } }
}

export async function renderPath(
  renderer: PathRenderer,
  view: View,
  hour: number,
  lights: CityLights = 'auto',
  shadowLights = 3,
) {
  renderer.setSize(innerWidth, innerHeight)
  const scene = new T.Scene()
  const lighting = await buildScene(scene)
  lighting.setShadowLimit(shadowLights)
  lighting.setHour(hour, lights)
  useReferenceSky(scene)
  const camera = new T.PerspectiveCamera(view[5], innerWidth / innerHeight, 0.125, 790)
  frame(view, hour).frameCamera!(camera, origin)
  renderer.toneMapping = T.AgXToneMapping
  renderer.toneMappingExposure = lighting.exposure
  let first = true
  renderer.setAnimationLoop(() => {
    renderer.render(scene, camera)
    if (first) console.log('Path triangles', renderer.info.render.triangles)
    first = false
  })
}
