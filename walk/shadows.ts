import * as T from 'three/webgpu'
import { Fn, float, mix, normalWorld, pmremTexture, uniform } from 'three/tsl'

export type Runtime = {
  readonly rayTracingEnabled?: boolean
  rayTracing?: { readonly enabled: boolean; readonly available: boolean }
  getHybridStats?(): unknown
}

/** The HDR cloud texture is neutral. In raster mode filter the daylight gradient
 * along with it so that a blue night sky also illuminates blue surfaces.
 * Three supplies the normal for irradiance and the reflection for radiance. */
function filteredSky(scene: T.Scene) {
  const sky = scene.userData.threeRTEnvironmentGradient
  if (!sky || !scene.environment) return null
  const tint = uniform(scene.userData.threeRTEnvironmentTint as T.Color)
  const band = uniform(sky.horizon as T.Color)
  const forward = uniform(sky.forward as T.Color)
  const sun = uniform(sky.direction as T.Vector3)
  const cloud = pmremTexture(scene.environment)
  const k = sky.falloff as number, p = sky.exponent as number
  // Cosine-weighted horizon fraction on a horizontal surface, and the
  // narrow-band approximation on a vertical one.
  const horizontal = (2 * (1 - (k + 1) * Math.exp(-k))) / (k * k)
  const vertical = Math.min(1, 4 / (Math.PI * k))
  return Fn((builder: T.NodeBuilder) => {
    const context = builder.context as {
      getUV?: () => T.Node<'vec3'>
      getTextureLevel?: () => T.Node<'float'>
    }
    const d = context.getUV?.() ?? normalWorld
    const rough = context.getTextureLevel?.() ?? float(1)
    const blur = rough.mul(rough)
    const level = d.y.abs()
    const horizon = mix(level.mul(-k).exp(), mix(vertical, horizontal, level), blur)
    const exponent = float(p).div(blur.mul(blur).mul(p - 1).add(1))
    // Broaden the forward lobe without increasing its integrated energy.
    const lobe = d.dot(sun).saturate().pow(exponent).mul(exponent.add(1)).div(p + 1)
    return cloud.rgb.mul(mix(tint, band, horizon).add(forward.mul(lobe)))
  })()
}

/** The same sun and fixtures drive a hardware trace or a conventional sun map.
 * Constrain the raster sampler budget to a single directional map. */
export function shadowMode(renderer: T.WebGPURenderer & Runtime, scene: T.Scene) {
  const sun = scene.children.find((child): child is T.DirectionalLight => child instanceof T.DirectionalLight)
  if (!sun) throw new Error('Missing daylight source')
  const local: T.Light[] = []
  scene.traverse((object) => {
    if (object !== sun && object instanceof T.Light && object.castShadow) local.push(object)
  })
  const centre = new T.Vector3()
  const right = new T.Vector3()
  const up = new T.Vector3()
  const direction = new T.Vector3()
  const environment = scene.environmentNode
  let filtered: ReturnType<typeof filteredSky> | undefined
  const width = 84
  const resolution = 3072
  const step = width / resolution
  const snap = (x: number) => Math.round(x / step) * step - x
  let maps: boolean | undefined
  return (camera: T.Camera) => {
    const rt = renderer.rayTracing
    const enabled = renderer.rayTracingEnabled ?? rt?.enabled ?? !!renderer.getHybridStats
    const raster = !enabled || rt?.available === false
    if (maps !== raster) {
      maps = raster
      renderer.shadowMap.enabled = maps
      if (maps && filtered === undefined) filtered = filteredSky(scene)
      scene.environmentNode = maps ? filtered : environment
      for (const light of local) light.castShadow = !maps
      sun.shadow.autoUpdate = maps
      if (maps) {
        renderer.shadowMap.type = T.PCFShadowMap
        sun.shadow.mapSize.setScalar(resolution)
        sun.shadow.normalBias = 0.028
        sun.shadow.bias = -0.000042
        sun.shadow.radius = 1.55
        const extent = width * 0.5
        Object.assign(sun.shadow.camera, {
          near: 0.5, far: 330, left: -extent, right: extent, top: extent, bottom: -extent,
        })
        sun.shadow.camera.updateProjectionMatrix()
      } else {
        sun.target.position.setScalar(0)
        sun.target.updateMatrixWorld()
      }
    }
    if (!maps) return
    // Snap the view centre in light space so the shadow texels stay still while walking.
    direction.copy(sun.position).normalize()
    right.crossVectors(sun.up, direction).normalize()
    up.crossVectors(direction, right)
    centre.copy(camera.position)
    centre.addScaledVector(right, snap(centre.dot(right))).addScaledVector(up, snap(centre.dot(up)))
    sun.target.position.copy(centre)
    sun.target.updateMatrixWorld()
    sun.position.add(centre)
  }
}
